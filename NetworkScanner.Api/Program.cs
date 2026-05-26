using Microsoft.EntityFrameworkCore;
using Microsoft.Data.Sqlite;
using NetworkScanner.Api.Models;
using NetworkScanner.Api.Services;
using Scalar.AspNetCore;
using System.Diagnostics;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddOpenApi();
builder.Services.Configure<SecretOptions>(builder.Configuration.GetSection("Secrets"));
builder.Services.Configure<AlarmRuleOptions>(builder.Configuration.GetSection("Alarms"));

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=/app/data/networkscanner.db;Mode=ReadWriteCreate;Cache=Shared";
if (builder.Environment.IsEnvironment("Testing") && string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("DefaultConnection")))
{
    connectionString = "Data Source=networkscanner-testing.db;Mode=ReadWriteCreate;Cache=Shared";
}

builder.Services.AddDbContextFactory<NetworkScannerDbContext>(opt => opt.UseSqlite(connectionString));
builder.Services.AddScoped<NetworkScannerDbContext>(sp => sp.GetRequiredService<IDbContextFactory<NetworkScannerDbContext>>().CreateDbContext());
builder.Services.AddScoped<IDeviceRepository, EfDeviceRepository>();
builder.Services.AddScoped<ITopologyRepository, EfTopologyRepository>();
builder.Services.AddScoped<TopologyService>();
builder.Services.AddSingleton<IScannerProvider, ScannerProvider>();
builder.Services.AddSingleton<ScanOrchestrator>();
builder.Services.AddSingleton<ISecretProvider, CompositeSecretProvider>();
builder.Services.AddSingleton<IAlarmRuleEngine, AlarmRuleEngine>();
builder.Services.AddHostedService<ScanWorker>();

var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<NetworkScannerDbContext>();
    var secrets = (CompositeSecretProvider)scope.ServiceProvider.GetRequiredService<ISecretProvider>();
    if (app.Environment.IsEnvironment("Testing")) db.Database.EnsureCreated();
    else db.Database.Migrate();
    await secrets.ValidateRequiredSecretsOrThrowAsync(CancellationToken.None);
}

if (app.Configuration.GetValue("Docs:Enabled", true))
{
    app.MapOpenApi();
    app.MapScalarApiReference("/docs", o => { o.Title = "NetworkScanner API"; o.Theme = ScalarTheme.BluePlanet; });
}

app.UseHsts();
app.UseHttpsRedirection();
app.Use(async (ctx, next) =>
{
    var traceId = Activity.Current?.TraceId.ToString() ?? ctx.TraceIdentifier;
    ctx.Response.Headers["X-Trace-Id"] = traceId;
    var sw = Stopwatch.StartNew();
    using var scope = app.Logger.BeginScope(new Dictionary<string, object?>
    {
        ["trace_id"] = traceId,
        ["method"] = ctx.Request.Method,
        ["path"] = ctx.Request.Path.Value
    });
    await next();
    sw.Stop();
    var route = ctx.GetEndpoint()?.DisplayName ?? ctx.Request.Path.Value ?? "unknown";
    ObservabilityMetrics.Track(route, ctx.Response.StatusCode, sw.Elapsed.TotalMilliseconds);
    app.Logger.LogInformation("request_completed trace_id={TraceId} method={Method} path={Path} status={StatusCode} elapsed_ms={ElapsedMs}",
        traceId, ctx.Request.Method, ctx.Request.Path.Value, ctx.Response.StatusCode, Math.Round(sw.Elapsed.TotalMilliseconds, 2));
});

app.MapGet("/health/live", () => Results.Ok(new { status = "alive", checkedAt = DateTimeOffset.UtcNow }))
    .WithTags("Health");
app.MapGet("/health/ready", async (NetworkScannerDbContext db, CancellationToken ct) =>
{
    var result = await HealthChecks.DeepCheckAsync(db, ct);
    return result.Status == "ok" ? Results.Ok(result) : Results.Problem("Readiness check failed", statusCode: 503);
})
    .WithTags("Health");
app.MapGet("/metrics", () => Results.Text(ObservabilityMetrics.ToPrometheus(), "text/plain; version=0.0.4"))
    .WithTags("Observability");
app.MapGet("/api/secrets/status", async (ISecretProvider secrets, NetworkScannerDbContext db, CancellationToken ct) =>
{
    var keys = new[] { "DISCOVERY_USERNAME", "DISCOVERY_PASSWORD", "AXIS_ROOT_PASSWORD" };
    var list = new List<SecretState>();
    foreach (var k in keys)
    {
        var s = await secrets.GetStateAsync(k, ct);
        list.Add(s);
        if (s.RotationDue)
        {
            var fp = $"secret:rotation_due:{s.Key}";
            var exists = await db.AlarmEvents.AnyAsync(x => x.Fingerprint == fp && x.Status != AlarmStatus.Resolved, ct);
            if (!exists)
            {
                await db.AlarmEvents.AddAsync(new AlarmEvent(Guid.NewGuid(), Guid.Empty, fp, AlarmSeverity.Warning, AlarmStatus.Open, "secret", s.Key, $"Secret rotation due for {s.Key}", DateTimeOffset.UtcNow, null, null, null, null, null), ct);
            }
        }
    }
    await db.SaveChangesAsync(ct);
    return Results.Ok(list);
})
    .WithTags("Secrets");
app.MapPost("/api/secrets/rotate-hook", async (RotateSecretRequest request, ISecretProvider secrets, CancellationToken ct) =>
{
    await secrets.MarkRotatedAsync(request.Key, request.RotatedAt ?? DateTimeOffset.UtcNow, ct);
    return Results.Accepted($"/api/secrets/status", new { request.Key, rotatedAt = request.RotatedAt ?? DateTimeOffset.UtcNow });
})
    .WithTags("Secrets");
app.MapGet("/api/alarms", async (NetworkScannerDbContext db, CancellationToken ct) =>
{
    try
    {
        var alarms = (await db.AlarmEvents.AsNoTracking().ToListAsync(ct))
            .OrderByDescending(x => x.OpenedAt)
            .Take(200)
            .ToList();
        return Results.Ok(alarms);
    }
    catch (Exception)
    {
        return Results.Ok(Array.Empty<AlarmEvent>());
    }
})
    .WithTags("Alarms");
app.MapPost("/api/alarms/{id:guid}/ack", async (Guid id, AlarmLifecycleRequest request, NetworkScannerDbContext db, CancellationToken ct) =>
{
    AlarmEvent? a;
    try
    {
        a = await db.AlarmEvents.FirstOrDefaultAsync(x => x.Id == id, ct);
    }
    catch (SqliteException)
    {
        return Results.NotFound();
    }
    if (a is null) return Results.NotFound();
    if (a.Status == AlarmStatus.Resolved) return Results.Conflict(new { message = "resolved alarm cannot be acknowledged" });
    db.Entry(a).CurrentValues.SetValues(a with { Status = AlarmStatus.Acknowledged, AcknowledgedAt = DateTimeOffset.UtcNow, AcknowledgedBy = request.Actor, Note = request.Note });
    await db.SaveChangesAsync(ct);
    return Results.Ok();
})
    .WithTags("Alarms");
app.MapPost("/api/alarms/{id:guid}/resolve", async (Guid id, AlarmLifecycleRequest request, NetworkScannerDbContext db, CancellationToken ct) =>
{
    AlarmEvent? a;
    try
    {
        a = await db.AlarmEvents.FirstOrDefaultAsync(x => x.Id == id, ct);
    }
    catch (SqliteException)
    {
        return Results.NotFound();
    }
    if (a is null) return Results.NotFound();
    db.Entry(a).CurrentValues.SetValues(a with { Status = AlarmStatus.Resolved, ResolvedAt = DateTimeOffset.UtcNow, ResolvedBy = request.Actor, Note = request.Note });
    await db.SaveChangesAsync(ct);
    return Results.Ok();
})
    .WithTags("Alarms");

app.MapPost("/api/scans", async (CreateScanRequest request, ScanOrchestrator orchestrator, CancellationToken ct) =>
{
    var job = await orchestrator.EnqueueAsync(request, ct);
    return Results.Accepted($"/api/scans/{job.Id}", job);
})
    .WithTags("Scans");

app.MapGet("/api/scans/{id:guid}", (Guid id, ScanOrchestrator orchestrator) => orchestrator.TryGetJob(id, out var job) ? Results.Ok(job) : Results.NotFound())
    .WithTags("Scans");

app.MapGet("/api/read/public", async (IDeviceRepository deviceRepo, TopologyService topologyService, CancellationToken ct) =>
{
    var devices = await deviceRepo.ListAsync(ct);
    var tree = await topologyService.BuildTreeAsync(ct);
    var safe = devices.Select(d => new PublicDeviceView(d.Id, d.Vendor, d.Model, d.Type.ToString(), MaskIp(d.IpAddress), d.ScanEnvironment, d.SourceCidr, d.SiteCode, d.Building, d.Floor, d.VrfName)).ToList();
    return Results.Ok(new PublicReadView(safe, tree));
})
    .WithTags("Read");

app.MapGet("/api/read/admin", async (IDeviceRepository deviceRepo, ITopologyRepository topoRepo, TopologyService topologyService, CancellationToken ct) =>
{
    var devices = await deviceRepo.ListAsync(ct);
    var interfaces = await topoRepo.ListInterfacesAsync(ct);
    var links = await topoRepo.ListLinksAsync(ct);
    var neighbors = await topoRepo.ListNeighborsAsync(ct);
    var stpInstances = await topoRepo.ListStpInstancesAsync(ct);
    var stpPortStates = await topoRepo.ListStpPortStatesAsync(ct);
    var lacpPortChannels = await topoRepo.ListLacpPortChannelsAsync(ct);
    var lacpMembers = await topoRepo.ListLacpMembersAsync(ct);
    var fdbEntries = await topoRepo.ListFdbEntriesAsync(ct);
    var arpEntries = await topoRepo.ListArpEntriesAsync(ct);
    var routeEntries = await topoRepo.ListRouteEntriesAsync(ct);
    var tree = await topologyService.BuildTreeAsync(ct);
    var coverage = new CoverageSummary(devices.Count, devices.Count(x => x.SnmpReachable), devices.Count(x => x.SshReachable), devices.Count(x => x.LldpEnabled), devices.Count(x => x.PartialData));

    return Results.Ok(new AdminReadView(devices, interfaces, links, neighbors, stpInstances, stpPortStates, lacpPortChannels, lacpMembers, fdbEntries, arpEntries, routeEntries, tree, coverage));
})
    .WithTags("Read");

app.MapGet("/api/read/history", async (ITopologyRepository topoRepo, int? take, CancellationToken ct) =>
{
    var normalizedTake = !take.HasValue || take.Value <= 0 ? 20 : Math.Min(take.Value, 100);
    var snapshots = await topoRepo.ListSnapshotsAsync(normalizedTake, ct);
    return Results.Ok(snapshots);
})
    .WithTags("Read");

app.MapGet("/api/read/history/{snapshotId:guid}", async (Guid snapshotId, ITopologyRepository topoRepo, CancellationToken ct) =>
{
    var diffs = await topoRepo.ListDiffsAsync(snapshotId, ct);
    return Results.Ok(diffs);
})
    .WithTags("Read");

app.MapDelete("/api/devices", async (IDeviceRepository repository, CancellationToken ct) => { await repository.ClearAsync(ct); return Results.NoContent(); })
    .WithTags("Admin");

app.Run();

static string MaskIp(string ip)
{
    var p = ip.Split('.');
    return p.Length == 4 ? $"{p[0]}.{p[1]}.x.x" : "x.x.x.x";
}

public record CreateScanRequest(string Environment, string TargetCidr, int Seed, string Username, string FaultProfile = "none", int DeviceCount = 20);
public record PublicDeviceView(Guid Id, string Vendor, string Model, string Type, string IpAddressMasked, string ScanEnvironment, string SourceCidr, string SiteCode, string Building, string Floor, string VrfName);
public record PublicReadView(IReadOnlyCollection<PublicDeviceView> Devices, IReadOnlyCollection<TopologyNode> TopologyTree);
public record AdminReadView(
    IReadOnlyCollection<NetworkDevice> Devices,
    IReadOnlyCollection<DeviceInterface> Interfaces,
    IReadOnlyCollection<DeviceLink> Links,
    IReadOnlyCollection<LldpNeighbor> Neighbors,
    IReadOnlyCollection<StpInstance> StpInstances,
    IReadOnlyCollection<StpPortState> StpPortStates,
    IReadOnlyCollection<LacpPortChannel> LacpPortChannels,
    IReadOnlyCollection<LacpMember> LacpMembers,
    IReadOnlyCollection<FdbEntry> FdbEntries,
    IReadOnlyCollection<ArpEntry> ArpEntries,
    IReadOnlyCollection<RouteEntry> RouteEntries,
    IReadOnlyCollection<TopologyNode> TopologyTree,
    CoverageSummary CoverageSummary);

public partial class Program { }
public record RotateSecretRequest(string Key, DateTimeOffset? RotatedAt);
public record AlarmLifecycleRequest(string Actor, string? Note);

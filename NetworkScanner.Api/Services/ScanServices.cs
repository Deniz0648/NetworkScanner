using Microsoft.EntityFrameworkCore;
using NetworkScanner.Api.Models;

namespace NetworkScanner.Api.Services;

public interface IDeviceRepository { Task UpsertBatchAsync(IEnumerable<NetworkDevice> devices, CancellationToken ct); Task<IReadOnlyCollection<NetworkDevice>> ListAsync(CancellationToken ct); Task ClearAsync(CancellationToken ct); }
public interface ITopologyRepository
{
    Task ReplaceTopologyAsync(SimulatedScanResult scan, CancellationToken ct);
    Task<IReadOnlyCollection<DeviceInterface>> ListInterfacesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<DeviceLink>> ListLinksAsync(CancellationToken ct);
    Task<IReadOnlyCollection<LldpNeighbor>> ListNeighborsAsync(CancellationToken ct);
    Task<IReadOnlyCollection<StpInstance>> ListStpInstancesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<StpPortState>> ListStpPortStatesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<LacpPortChannel>> ListLacpPortChannelsAsync(CancellationToken ct);
    Task<IReadOnlyCollection<LacpMember>> ListLacpMembersAsync(CancellationToken ct);
    Task<IReadOnlyCollection<FdbEntry>> ListFdbEntriesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<ArpEntry>> ListArpEntriesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<RouteEntry>> ListRouteEntriesAsync(CancellationToken ct);
    Task<IReadOnlyCollection<ScanSnapshot>> ListSnapshotsAsync(int take, CancellationToken ct);
    Task<IReadOnlyCollection<ScanDiffEvent>> ListDiffsAsync(Guid snapshotId, CancellationToken ct);
}

public sealed class EfTopologyRepository(IDbContextFactory<NetworkScannerDbContext> dbFactory, IAlarmRuleEngine alarmRuleEngine) : ITopologyRepository
{
    public async Task ReplaceTopologyAsync(SimulatedScanResult scan, CancellationToken ct)
    {
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        var oldInterfaces = await db.Interfaces.AsNoTracking().ToListAsync(ct);
        var oldLinks = await db.Links.AsNoTracking().ToListAsync(ct);
        await UpsertByIdAsync(db.Interfaces, scan.Interfaces, x => x.Id, ct);
        await UpsertByIdAsync(db.Links, scan.Links, x => x.Id, ct);
        await UpsertByIdAsync(db.LldpNeighbors, scan.Neighbors, x => x.Id, ct);
        await UpsertByIdAsync(db.StpInstances, scan.StpInstances, x => x.Id, ct);
        await UpsertByIdAsync(db.StpPortStates, scan.StpPortStates, x => x.Id, ct);
        await UpsertByIdAsync(db.LacpPortChannels, scan.LacpPortChannels, x => x.Id, ct);
        await UpsertByIdAsync(db.LacpMembers, scan.LacpMembers, x => x.Id, ct);
        await UpsertByIdAsync(db.FdbEntries, scan.FdbEntries, x => x.Id, ct);
        await UpsertByIdAsync(db.ArpEntries, scan.ArpEntries, x => x.Id, ct);
        await UpsertByIdAsync(db.RouteEntries, scan.RouteEntries, x => x.Id, ct);

        var snapshot = new ScanSnapshot(Guid.NewGuid(), DateTimeOffset.UtcNow, scan.Devices.FirstOrDefault()?.ScanEnvironment ?? "unknown", scan.Devices.FirstOrDefault()?.SourceCidr ?? "unknown", scan.Devices.Count, scan.Interfaces.Count, scan.Links.Count);
        await db.ScanSnapshots.AddAsync(snapshot, ct);
        var diffEvents = new List<ScanDiffEvent>();
        DiffByKey(oldInterfaces, scan.Interfaces, x => $"{x.DeviceId}:{x.Name}", "interface", snapshot.Id, diffEvents);
        DiffByKey(oldLinks, scan.Links, x => $"{x.SourceDeviceId}:{x.SourceInterfaceId}->{x.TargetDeviceId}:{x.TargetInterfaceId}", "link", snapshot.Id, diffEvents);
        if (diffEvents.Count > 0) await db.ScanDiffEvents.AddRangeAsync(diffEvents, ct);
        await UpsertAlarmsFromDiffsAsync(db, snapshot.Id, diffEvents, alarmRuleEngine, ct);
        await db.SaveChangesAsync(ct);
    }
    public async Task<IReadOnlyCollection<DeviceInterface>> ListInterfacesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.Interfaces.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<DeviceLink>> ListLinksAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.Links.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<LldpNeighbor>> ListNeighborsAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.LldpNeighbors.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<StpInstance>> ListStpInstancesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.StpInstances.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<StpPortState>> ListStpPortStatesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.StpPortStates.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<LacpPortChannel>> ListLacpPortChannelsAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.LacpPortChannels.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<LacpMember>> ListLacpMembersAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.LacpMembers.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<FdbEntry>> ListFdbEntriesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.FdbEntries.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<ArpEntry>> ListArpEntriesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.ArpEntries.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<RouteEntry>> ListRouteEntriesAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.RouteEntries.AsNoTracking().ToListAsync(ct); }
    public async Task<IReadOnlyCollection<ScanSnapshot>> ListSnapshotsAsync(int take, CancellationToken ct)
    {
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        return (await db.ScanSnapshots.AsNoTracking().ToListAsync(ct))
            .OrderByDescending(x => x.CreatedAt)
            .Take(take)
            .ToList();
    }
    public async Task<IReadOnlyCollection<ScanDiffEvent>> ListDiffsAsync(Guid snapshotId, CancellationToken ct)
    {
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        return (await db.ScanDiffEvents.AsNoTracking().Where(x => x.SnapshotId == snapshotId).ToListAsync(ct))
            .OrderBy(x => x.CreatedAt)
            .ToList();
    }

    private static void DiffByKey<T>(IEnumerable<T> oldItems, IEnumerable<T> newItems, Func<T, string> keySelector, string entityType, Guid snapshotId, List<ScanDiffEvent> diffEvents)
    {
        var oldMap = oldItems.ToDictionary(keySelector, x => x);
        var newMap = newItems.ToDictionary(keySelector, x => x);
        foreach (var k in newMap.Keys.Except(oldMap.Keys))
            diffEvents.Add(new ScanDiffEvent(Guid.NewGuid(), snapshotId, entityType, k, "added", DateTimeOffset.UtcNow, "new entity discovered"));
        foreach (var k in oldMap.Keys.Except(newMap.Keys))
            diffEvents.Add(new ScanDiffEvent(Guid.NewGuid(), snapshotId, entityType, k, "removed", DateTimeOffset.UtcNow, "entity no longer visible"));
        foreach (var k in oldMap.Keys.Intersect(newMap.Keys))
            if (!Equals(oldMap[k], newMap[k]))
                diffEvents.Add(new ScanDiffEvent(Guid.NewGuid(), snapshotId, entityType, k, "updated", DateTimeOffset.UtcNow, "entity changed"));
    }

    private static async Task UpsertAlarmsFromDiffsAsync(NetworkScannerDbContext db, Guid snapshotId, List<ScanDiffEvent> diffs, IAlarmRuleEngine alarmRuleEngine, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var matches = alarmRuleEngine.Match(diffs);
        var fingerprintsNow = matches.Select(m => $"rule:{m.Diff.EntityType}:{m.Diff.EntityId}:{m.Diff.ChangeType}").ToHashSet();
        var open = await db.AlarmEvents.Where(a => a.Status != AlarmStatus.Resolved).ToListAsync(ct);
        foreach (var m in matches)
        {
            var d = m.Diff;
            var fp = $"rule:{d.EntityType}:{d.EntityId}:{d.ChangeType}";
            if (open.Any(a => a.Fingerprint == fp)) continue;
            var msg = m.Rule.MessageTemplate.Replace("{entityType}", d.EntityType, StringComparison.OrdinalIgnoreCase).Replace("{changeType}", d.ChangeType, StringComparison.OrdinalIgnoreCase);
            await db.AlarmEvents.AddAsync(new AlarmEvent(Guid.NewGuid(), snapshotId, fp, m.Rule.Severity, AlarmStatus.Open, d.EntityType, d.EntityId, msg, now, null, null, null, null, null), ct);
        }
        foreach (var a in open.Where(a => a.Fingerprint.StartsWith("rule:") && !fingerprintsNow.Contains(a.Fingerprint)))
            db.Entry(a).CurrentValues.SetValues(a with { Status = AlarmStatus.Resolved, ResolvedAt = now, ResolvedBy = "system", Note = "auto-resolved: condition cleared" });
    }

    private static async Task UpsertByIdAsync<T, TKey>(DbSet<T> set, IEnumerable<T> incoming, Func<T, TKey> keySelector, CancellationToken ct)
        where T : class where TKey : notnull
    {
        var current = await set.ToListAsync(ct);
        var currentMap = current.ToDictionary(keySelector, x => x);
        var inList = incoming.ToList();
        var incomingMap = inList.ToDictionary(keySelector, x => x);
        var removeKeys = currentMap.Keys.Except(incomingMap.Keys).ToList();
        if (removeKeys.Count > 0) set.RemoveRange(current.Where(x => removeKeys.Contains(keySelector(x))));
        foreach (var item in inList)
        {
            var k = keySelector(item);
            if (currentMap.TryGetValue(k, out var ex))
            {
                if (!Equals(ex, item)) set.Entry(ex).CurrentValues.SetValues(item);
            }
            else await set.AddAsync(item, ct);
        }
    }
}

public sealed record SimulatedScanResult(IReadOnlyCollection<NetworkDevice> Devices, IReadOnlyCollection<DeviceInterface> Interfaces, IReadOnlyCollection<DeviceLink> Links, IReadOnlyCollection<LldpNeighbor> Neighbors, IReadOnlyCollection<StpInstance> StpInstances, IReadOnlyCollection<StpPortState> StpPortStates, IReadOnlyCollection<LacpPortChannel> LacpPortChannels, IReadOnlyCollection<LacpMember> LacpMembers, IReadOnlyCollection<FdbEntry> FdbEntries, IReadOnlyCollection<ArpEntry> ArpEntries, IReadOnlyCollection<RouteEntry> RouteEntries, CoverageSummary Coverage);

public sealed class EfDeviceRepository(IDbContextFactory<NetworkScannerDbContext> dbFactory) : IDeviceRepository
{
    public async Task UpsertBatchAsync(IEnumerable<NetworkDevice> devices, CancellationToken ct)
    {
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        var incoming = devices.ToDictionary(x => x.Id, x => x);
        var existing = await db.Devices.ToDictionaryAsync(x => x.Id, ct);

        var toRemove = existing.Keys.Except(incoming.Keys).ToList();
        if (toRemove.Count > 0)
        {
            var removed = db.Devices.Where(x => toRemove.Contains(x.Id));
            db.Devices.RemoveRange(removed);
        }

        foreach (var kv in incoming)
        {
            if (existing.TryGetValue(kv.Key, out var cur))
            {
                if (!Equals(cur, kv.Value)) db.Entry(cur).CurrentValues.SetValues(kv.Value);
            }
            else
            {
                await db.Devices.AddAsync(kv.Value, ct);
            }
        }

        await db.SaveChangesAsync(ct);
    }
    public async Task<IReadOnlyCollection<NetworkDevice>> ListAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); return await db.Devices.AsNoTracking().OrderBy(x => x.IpAddress).ToListAsync(ct); }
    public async Task ClearAsync(CancellationToken ct) { await using var db = await dbFactory.CreateDbContextAsync(ct); db.Devices.RemoveRange(db.Devices); db.Interfaces.RemoveRange(db.Interfaces); db.Links.RemoveRange(db.Links); db.LldpNeighbors.RemoveRange(db.LldpNeighbors); db.StpInstances.RemoveRange(db.StpInstances); db.StpPortStates.RemoveRange(db.StpPortStates); db.LacpPortChannels.RemoveRange(db.LacpPortChannels); db.LacpMembers.RemoveRange(db.LacpMembers); db.FdbEntries.RemoveRange(db.FdbEntries); db.ArpEntries.RemoveRange(db.ArpEntries); db.RouteEntries.RemoveRange(db.RouteEntries); await db.SaveChangesAsync(ct); }
}

public interface IScannerProvider { Task<SimulatedScanResult> SimulateAsync(ScanJob job, CancellationToken ct); }

public sealed class ScannerProvider : IScannerProvider
{
    private readonly Dictionary<FaultProfile, (double snmp, double ssh, double lldp, double partial)> _fault = new()
    {
        [FaultProfile.None] = (0, 0, 0, 0),
        [FaultProfile.Low] = (0.05, 0.04, 0.06, 0.08),
        [FaultProfile.Medium] = (0.15, 0.12, 0.15, 0.2),
        [FaultProfile.High] = (0.3, 0.25, 0.3, 0.35)
    };

    public Task<SimulatedScanResult> SimulateAsync(ScanJob job, CancellationToken ct)
    {
        var r = new Random(job.Seed); var now = DateTimeOffset.UtcNow;
        var devices = new List<NetworkDevice>(); var interfaces = new List<DeviceInterface>(); var links = new List<DeviceLink>(); var neighbors = new List<LldpNeighbor>();
        var stpInstances = new List<StpInstance>(); var stpPortStates = new List<StpPortState>(); var lacpPcs = new List<LacpPortChannel>(); var lacpMembers = new List<LacpMember>();
        var fdb = new List<FdbEntry>(); var arp = new List<ArpEntry>(); var route = new List<RouteEntry>();

        var fp = _fault[job.FaultProfile];
        var types = new[] { DeviceType.Backbone, DeviceType.L3Switch, DeviceType.L2Switch, DeviceType.Camera };

        for (var i = 0; i < job.DeviceCount; i++)
        {
            var t = types[Math.Min(i / Math.Max(1, job.DeviceCount / 4), 3)];
            var id = Guid.NewGuid(); var site = 10 + (i % 3) * 10; var role = t == DeviceType.Backbone ? 1 : t == DeviceType.L3Switch ? 2 : t == DeviceType.L2Switch ? 3 : 4;
            var ip = $"10.{site}.{role}.{(i % 253) + 1}"; var vrf = t == DeviceType.Backbone ? "VRF-CORE" : t == DeviceType.L3Switch ? "VRF-DIST" : t == DeviceType.L2Switch ? "VRF-ACCESS" : "VRF-IOT";
            var issues = new List<string>();
            var snmpOk = r.NextDouble() >= fp.snmp; if (!snmpOk) issues.Add("snmp_timeout");
            var sshOk = r.NextDouble() >= fp.ssh; if (!sshOk) issues.Add("ssh_auth_fail");
            var lldpOn = r.NextDouble() >= fp.lldp; if (!lldpOn) issues.Add("lldp_disabled");
            var partial = r.NextDouble() < fp.partial; if (partial) issues.Add("partial_data");

            devices.Add(new NetworkDevice(id, t == DeviceType.Camera ? "Axis" : "Cisco", t == DeviceType.Camera ? "P3265-LVE" : "C9300", t, ip, $"AA:BB:CC:{i:X2}:{(i + 1):X2}:{(i + 2):X2}", $"SN-{i:00000000}", "1.0.0", now, job.Environment, job.TargetCidr, i % 2 == 0 ? SimulationSource.Snmp : SimulationSource.Ssh, job.CredentialUsername, site == 10 ? "IST-DC" : site == 20 ? "ANK-DC" : "IZM-DC", "HQ", t == DeviceType.Backbone ? "F00" : "F01", $"R{(i % 30) + 1:00}", vrf, snmpOk, sshOk, lldpOn, partial, [.. issues]));

            interfaces.Add(new DeviceInterface(Guid.NewGuid(), id, "Gi0/1", true, !partial || r.NextDouble() > 0.5, 1000, InterfaceRole.Uplink, true, 1, "10,20,30,40", 0, "Uplink"));
            interfaces.Add(new DeviceInterface(Guid.NewGuid(), id, "Gi0/2", true, !partial || r.NextDouble() > 0.5, 1000, InterfaceRole.Downlink, true, 1, "10,20,30,40", 0, "Downlink"));
            interfaces.Add(new DeviceInterface(Guid.NewGuid(), id, "Gi0/10", true, !partial || r.NextDouble() > 0.3, 100, InterfaceRole.Access, false, 1, "", t == DeviceType.Camera ? 30 : 20, "Edge Access"));
        }

        var byType = devices.GroupBy(x => x.Type).ToDictionary(g => g.Key, g => g.ToList());
        var core = byType.GetValueOrDefault(DeviceType.Backbone)?.FirstOrDefault(); var dists = byType.GetValueOrDefault(DeviceType.L3Switch) ?? []; var access = byType.GetValueOrDefault(DeviceType.L2Switch) ?? []; var cams = byType.GetValueOrDefault(DeviceType.Camera) ?? [];
        DeviceInterface Intf(Guid d, string n) => interfaces.First(x => x.DeviceId == d && x.Name == n);
        void Link(NetworkDevice a, string ai, NetworkDevice b, string bi, string cap)
        {
            if (!a.LldpEnabled || !b.LldpEnabled) return;
            var ia = Intf(a.Id, ai); var ib = Intf(b.Id, bi);
            links.Add(new DeviceLink(Guid.NewGuid(), a.Id, ia.Id, b.Id, ib.Id, "LLDP"));
            neighbors.Add(new LldpNeighbor(Guid.NewGuid(), a.Id, ia.Id, b.Id, ib.Id, cap));
            neighbors.Add(new LldpNeighbor(Guid.NewGuid(), b.Id, ib.Id, a.Id, ia.Id, cap));
        }
        if (core is not null)
        {
            foreach (var d in dists) Link(core, "Gi0/2", d, "Gi0/1", "Bridge,Router");
            for (var i = 0; i < access.Count; i++) Link(dists[i % Math.Max(1, dists.Count)], "Gi0/2", access[i], "Gi0/1", "Bridge");
            for (var i = 0; i < cams.Count; i++) Link(access[i % Math.Max(1, access.Count)], "Gi0/10", cams[i], "Gi0/1", "Station");
            stpInstances.Add(new StpInstance(Guid.NewGuid(), 10, core.Id, 4096, "RSTP")); stpInstances.Add(new StpInstance(Guid.NewGuid(), 20, core.Id, 4096, "RSTP")); stpInstances.Add(new StpInstance(Guid.NewGuid(), 30, core.Id, 4096, "RSTP"));
        }

        foreach (var i in interfaces.Where(x => x.IsTrunk || x.Role == InterfaceRole.Access))
            stpPortStates.Add(new StpPortState(Guid.NewGuid(), i.IsTrunk ? 10 : i.AccessVlan, i.DeviceId, i.Id, i.Role.ToString().ToLowerInvariant(), (i.Role == InterfaceRole.Downlink && r.Next(0, 10) == 0) ? "blocking" : "forwarding"));

        foreach (var d in dists.Concat(access).Where(x => !x.PartialData).Take(Math.Max(1, dists.Count / 2 + access.Count / 4)))
        {
            var po = new LacpPortChannel(Guid.NewGuid(), d.Id, "Po1", "active", d.SshReachable);
            lacpPcs.Add(po);
            foreach (var m in interfaces.Where(x => x.DeviceId == d.Id && (x.Name == "Gi0/1" || x.Name == "Gi0/2"))) lacpMembers.Add(new LacpMember(Guid.NewGuid(), po.Id, m.Id, d.SshReachable, d.SshReachable));
        }

        foreach (var d in devices.Where(x => x.SnmpReachable))
        {
            var acc = interfaces.First(x => x.DeviceId == d.Id && x.Name == "Gi0/10");
            fdb.Add(new FdbEntry(Guid.NewGuid(), acc.AccessVlan == 0 ? 20 : acc.AccessVlan, d.MacAddress, d.Id, acc.Id, "dynamic"));
            arp.Add(new ArpEntry(Guid.NewGuid(), d.Id, d.VrfName, d.IpAddress, d.MacAddress, acc.Id));
            if (!d.PartialData) route.Add(new RouteEntry(Guid.NewGuid(), d.Id, d.VrfName, "0.0.0.0/0", $"10.{d.IpAddress.Split('.')[1]}.{d.IpAddress.Split('.')[2]}.1", "Gi0/1", 10, "static"));
            if (!d.PartialData && d.Type is DeviceType.Backbone or DeviceType.L3Switch) route.Add(new RouteEntry(Guid.NewGuid(), d.Id, d.VrfName, $"10.{d.IpAddress.Split('.')[1]}.0.0/16", "connected", "Vlan10", 0, "connected"));
        }

        var coverage = new CoverageSummary(devices.Count, devices.Count(x => x.SnmpReachable), devices.Count(x => x.SshReachable), devices.Count(x => x.LldpEnabled), devices.Count(x => x.PartialData));
        return Task.FromResult(new SimulatedScanResult(devices, interfaces, links, neighbors, stpInstances, stpPortStates, lacpPcs, lacpMembers, fdb, arp, route, coverage));
    }
}

public sealed class TopologyService(IDeviceRepository deviceRepository, ITopologyRepository topologyRepository)
{
    public async Task<IReadOnlyCollection<TopologyNode>> BuildTreeAsync(CancellationToken ct)
    {
        var devices = await deviceRepository.ListAsync(ct); var links = await topologyRepository.ListLinksAsync(ct);
        var byId = devices.ToDictionary(d => d.Id);
        var children = links.GroupBy(l => l.SourceDeviceId).ToDictionary(g => g.Key, g => g.Select(x => x.TargetDeviceId).ToList());
        var targets = links.Select(l => l.TargetDeviceId).ToHashSet();
        var roots = devices.Where(d => d.Type == DeviceType.Backbone && !targets.Contains(d.Id)).ToList();
        if (roots.Count == 0) roots = devices.Where(d => !targets.Contains(d.Id)).ToList();
        if (roots.Count == 0 && devices.Count > 0) roots.Add(devices.First());
        TopologyNode Build(Guid id) { var d = byId[id]; var kids = children.TryGetValue(id, out var ids) ? ids.Where(byId.ContainsKey).Select(Build).ToList() : new(); return new TopologyNode(d.Id, $"{d.SiteCode} {d.Vendor} {d.Model}", d.Type, d.IpAddress, kids); }
        return roots.Select(r => Build(r.Id)).ToList();
    }
}

public sealed class ScanOrchestrator
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, ScanJob> _jobs = new();
    private readonly System.Threading.Channels.Channel<Guid> _queue = System.Threading.Channels.Channel.CreateUnbounded<Guid>();
    public async ValueTask<ScanJob> EnqueueAsync(CreateScanRequest request, CancellationToken ct)
    {
        var fp = Enum.TryParse<FaultProfile>(request.FaultProfile, true, out var parsed) ? parsed : FaultProfile.None;
        var job = new ScanJob(Guid.NewGuid(), request.Environment, request.TargetCidr, request.Seed, request.DeviceCount, request.Username, fp, ScanJobStatus.Queued, DateTimeOffset.UtcNow, null, null, null);
        ObservabilityMetrics.ScanQueued();
        _jobs[job.Id] = job; await _queue.Writer.WriteAsync(job.Id, ct); return job;
    }
    public bool TryGetJob(Guid id, out ScanJob? job) => _jobs.TryGetValue(id, out job);
    public IAsyncEnumerable<Guid> DequeueAllAsync(CancellationToken ct) => _queue.Reader.ReadAllAsync(ct);
    public void MarkRunning(Guid id) { if (_jobs.TryGetValue(id, out var j)) _jobs[id] = j with { Status = ScanJobStatus.Running, StartedAt = DateTimeOffset.UtcNow }; }
    public void MarkCompleted(Guid id) { if (_jobs.TryGetValue(id, out var j)) { _jobs[id] = j with { Status = ScanJobStatus.Completed, CompletedAt = DateTimeOffset.UtcNow }; ObservabilityMetrics.ScanCompleted(); } }
    public void MarkFailed(Guid id, string error) { if (_jobs.TryGetValue(id, out var j)) { _jobs[id] = j with { Status = ScanJobStatus.Failed, Error = error, CompletedAt = DateTimeOffset.UtcNow }; ObservabilityMetrics.ScanFailed(); } }
}

public sealed class ScanWorker(ScanOrchestrator orchestrator, IScannerProvider scanner, IServiceScopeFactory scopeFactory, ILogger<ScanWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var jobId in orchestrator.DequeueAllAsync(stoppingToken))
        {
            if (!orchestrator.TryGetJob(jobId, out var job) || job is null) continue;
            try
            {
                orchestrator.MarkRunning(jobId);
                var scan = await scanner.SimulateAsync(job, stoppingToken);
                using var scope = scopeFactory.CreateScope();
                var repository = scope.ServiceProvider.GetRequiredService<IDeviceRepository>();
                var topologyRepository = scope.ServiceProvider.GetRequiredService<ITopologyRepository>();
                await repository.UpsertBatchAsync(scan.Devices, stoppingToken);
                await topologyRepository.ReplaceTopologyAsync(scan, stoppingToken);
                orchestrator.MarkCompleted(jobId);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Scan job failed: {JobId}", jobId);
                orchestrator.MarkFailed(jobId, ex.Message);
            }
        }
    }
}

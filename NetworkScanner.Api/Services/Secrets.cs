using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.EntityFrameworkCore;
using NetworkScanner.Api.Models;

namespace NetworkScanner.Api.Services;

public sealed class SecretOptions
{
    public bool EnforceInProduction { get; set; } = true;
    public int RotationMaxAgeDays { get; set; } = 90;
}

public sealed record SecretState(
    string Key,
    string Source,
    bool Present,
    DateTimeOffset CheckedAt,
    DateTimeOffset? LastRotatedAt,
    int RotationMaxAgeDays,
    bool RotationDue,
    string Fingerprint);

public interface ISecretProvider
{
    Task<SecretState> GetStateAsync(string key, CancellationToken ct);
    Task MarkRotatedAsync(string key, DateTimeOffset rotatedAt, CancellationToken ct);
}

public sealed class CompositeSecretProvider(IConfiguration configuration, IWebHostEnvironment env, IOptions<SecretOptions> options, IDbContextFactory<NetworkScannerDbContext> dbFactory) : ISecretProvider
{
    public async Task<SecretState> GetStateAsync(string key, CancellationToken ct)
    {
        var checkedAt = DateTimeOffset.UtcNow;
        var envVal = configuration[$"Secrets:{key}"] ?? configuration[key];
        var filePath = configuration[$"Secrets:{key}:File"] ?? configuration[$"{key}__FILE"];
        string? fileVal = null;
        var source = "missing";
        if (!string.IsNullOrWhiteSpace(filePath) && File.Exists(filePath))
        {
            fileVal = File.ReadAllText(filePath).Trim();
            source = "file";
        }
        else if (!string.IsNullOrWhiteSpace(envVal))
        {
            source = "env";
        }

        var value = fileVal ?? envVal;
        var present = !string.IsNullOrWhiteSpace(value);
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        var records = await db.SecretRotationRecords.AsNoTracking().Where(x => x.Key == key).ToListAsync(ct);
        var rotatedAt = records.OrderByDescending(x => x.RotatedAt).Select(x => (DateTimeOffset?)x.RotatedAt).FirstOrDefault();
        var maxAge = Math.Max(1, options.Value.RotationMaxAgeDays);
        var due = rotatedAt.HasValue && (checkedAt - rotatedAt.Value).TotalDays >= maxAge;
        var fp = present ? Sha256Short(value!) : "none";

        return new SecretState(
            key,
            source,
            present,
            checkedAt,
            rotatedAt,
            maxAge,
            due,
            fp);
    }

    public async Task MarkRotatedAsync(string key, DateTimeOffset rotatedAt, CancellationToken ct)
    {
        await using var db = await dbFactory.CreateDbContextAsync(ct);
        try
        {
            await db.SecretRotationRecords.AddAsync(new SecretRotationRecord(Guid.NewGuid(), key, rotatedAt, DateTimeOffset.UtcNow), ct);
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException?.Message.Contains("no such table", StringComparison.OrdinalIgnoreCase) == true)
        {
            await db.Database.ExecuteSqlRawAsync("""
                CREATE TABLE IF NOT EXISTS SecretRotationRecords (
                    Id TEXT NOT NULL PRIMARY KEY,
                    Key TEXT NOT NULL,
                    RotatedAt TEXT NOT NULL,
                    RecordedAt TEXT NOT NULL
                );
                """, ct);
            await db.SecretRotationRecords.AddAsync(new SecretRotationRecord(Guid.NewGuid(), key, rotatedAt, DateTimeOffset.UtcNow), ct);
            await db.SaveChangesAsync(ct);
        }
    }

    public async Task ValidateRequiredSecretsOrThrowAsync(CancellationToken ct)
    {
        if (!options.Value.EnforceInProduction || !env.IsProduction()) return;

        var required = new[] { "DISCOVERY_USERNAME", "DISCOVERY_PASSWORD", "AXIS_ROOT_PASSWORD" };
        var missing = new List<string>();
        foreach (var k in required)
            if (!(await GetStateAsync(k, ct)).Present) missing.Add(k);
        if (missing.Count > 0)
            throw new InvalidOperationException($"Missing required secrets in production: {string.Join(", ", missing)}");
    }

    private static string Sha256Short(string value)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(value));
        return Convert.ToHexString(bytes)[..12];
    }
}

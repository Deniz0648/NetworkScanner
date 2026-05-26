using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using NetworkScanner.Api.Models;

namespace NetworkScanner.Api.Services;

public sealed class NetworkScannerDbContext(DbContextOptions<NetworkScannerDbContext> options) : DbContext(options)
{
    public DbSet<NetworkDevice> Devices => Set<NetworkDevice>();
    public DbSet<DeviceInterface> Interfaces => Set<DeviceInterface>();
    public DbSet<DeviceLink> Links => Set<DeviceLink>();
    public DbSet<LldpNeighbor> LldpNeighbors => Set<LldpNeighbor>();
    public DbSet<StpInstance> StpInstances => Set<StpInstance>();
    public DbSet<StpPortState> StpPortStates => Set<StpPortState>();
    public DbSet<LacpPortChannel> LacpPortChannels => Set<LacpPortChannel>();
    public DbSet<LacpMember> LacpMembers => Set<LacpMember>();
    public DbSet<FdbEntry> FdbEntries => Set<FdbEntry>();
    public DbSet<ArpEntry> ArpEntries => Set<ArpEntry>();
    public DbSet<RouteEntry> RouteEntries => Set<RouteEntry>();
    public DbSet<ScanSnapshot> ScanSnapshots => Set<ScanSnapshot>();
    public DbSet<ScanDiffEvent> ScanDiffEvents => Set<ScanDiffEvent>();
    public DbSet<AlarmEvent> AlarmEvents => Set<AlarmEvent>();
    public DbSet<SecretRotationRecord> SecretRotationRecords => Set<SecretRotationRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var issuesComparer = new ValueComparer<string[]>(
            (a, b) => (a ?? Array.Empty<string>()).SequenceEqual(b ?? Array.Empty<string>()),
            v => (v ?? Array.Empty<string>()).Aggregate(0, (h, s) => HashCode.Combine(h, s.GetHashCode(StringComparison.Ordinal))),
            v => (v ?? Array.Empty<string>()).ToArray());

        modelBuilder.Entity<NetworkDevice>().HasKey(x => x.Id);
        modelBuilder.Entity<NetworkDevice>()
            .Property(x => x.Issues)
            .HasConversion(v => string.Join('|', v), v => string.IsNullOrWhiteSpace(v) ? Array.Empty<string>() : v.Split('|', StringSplitOptions.RemoveEmptyEntries))
            .Metadata.SetValueComparer(issuesComparer);
        modelBuilder.Entity<DeviceInterface>().HasKey(x => x.Id);
        modelBuilder.Entity<DeviceInterface>().HasIndex(x => new { x.DeviceId, x.Name }).IsUnique();
        modelBuilder.Entity<DeviceLink>().HasKey(x => x.Id);
        modelBuilder.Entity<LldpNeighbor>().HasKey(x => x.Id);
        modelBuilder.Entity<StpInstance>().HasKey(x => x.Id);
        modelBuilder.Entity<StpPortState>().HasKey(x => x.Id);
        modelBuilder.Entity<LacpPortChannel>().HasKey(x => x.Id);
        modelBuilder.Entity<LacpMember>().HasKey(x => x.Id);
        modelBuilder.Entity<FdbEntry>().HasKey(x => x.Id);
        modelBuilder.Entity<ArpEntry>().HasKey(x => x.Id);
        modelBuilder.Entity<RouteEntry>().HasKey(x => x.Id);
        modelBuilder.Entity<ScanSnapshot>().HasKey(x => x.Id);
        modelBuilder.Entity<ScanDiffEvent>().HasKey(x => x.Id);
        modelBuilder.Entity<ScanDiffEvent>().HasIndex(x => x.SnapshotId);
        modelBuilder.Entity<ScanDiffEvent>().HasIndex(x => new { x.EntityType, x.EntityId });
        modelBuilder.Entity<AlarmEvent>().HasKey(x => x.Id);
        modelBuilder.Entity<AlarmEvent>().HasIndex(x => x.Fingerprint);
        modelBuilder.Entity<AlarmEvent>().HasIndex(x => x.Status);
        modelBuilder.Entity<SecretRotationRecord>().HasKey(x => x.Id);
        modelBuilder.Entity<SecretRotationRecord>().HasIndex(x => new { x.Key, x.RotatedAt });
    }
}

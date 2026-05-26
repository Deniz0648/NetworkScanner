using NetworkScanner.Api.Models;
using NetworkScanner.Api.Services;

namespace NetworkScanner.Tests;

public class TopologyServiceTests
{
    [Fact]
    public async Task BuildTreeAsync_ReturnsBackboneAsRoot()
    {
        var coreId = Guid.NewGuid();
        var l3Id = Guid.NewGuid();
        var l2Id = Guid.NewGuid();

        var devices = new List<NetworkDevice>
        {
            new(coreId, "Cisco", "Core", DeviceType.Backbone, "10.0.0.1", "AA", "S1", "1", DateTimeOffset.UtcNow, "dev-sim", "10.0.0.0/24", SimulationSource.Snmp, "root", "IST-DC", "HQ", "F00", "R01", "VRF-CORE", true, true, true, false, []),
            new(l3Id, "Cisco", "Dist", DeviceType.L3Switch, "10.0.0.2", "BB", "S2", "1", DateTimeOffset.UtcNow, "dev-sim", "10.0.0.0/24", SimulationSource.Snmp, "root", "IST-DC", "HQ", "F00", "R01", "VRF-DIST", true, true, true, false, []),
            new(l2Id, "Cisco", "Access", DeviceType.L2Switch, "10.0.0.3", "CC", "S3", "1", DateTimeOffset.UtcNow, "dev-sim", "10.0.0.0/24", SimulationSource.Snmp, "root", "IST-DC", "HQ", "F00", "R01", "VRF-ACCESS", true, true, true, false, [])
        };

        var links = new List<DeviceLink>
        {
            new(Guid.NewGuid(), coreId, Guid.NewGuid(), l3Id, Guid.NewGuid(), "LLDP"),
            new(Guid.NewGuid(), l3Id, Guid.NewGuid(), l2Id, Guid.NewGuid(), "LLDP")
        };

        var service = new TopologyService(new FakeDeviceRepository(devices), new FakeTopologyRepository(links));
        var tree = await service.BuildTreeAsync(CancellationToken.None);

        var root = Assert.Single(tree);
        Assert.Equal(coreId, root.DeviceId);
        Assert.Single(root.Children);
        Assert.Equal(l3Id, root.Children[0].DeviceId);
        Assert.Single(root.Children[0].Children);
        Assert.Equal(l2Id, root.Children[0].Children[0].DeviceId);
    }

    private sealed class FakeDeviceRepository(IEnumerable<NetworkDevice> devices) : IDeviceRepository
    {
        public Task UpsertBatchAsync(IEnumerable<NetworkDevice> devices, CancellationToken ct) => Task.CompletedTask;
        public Task<IReadOnlyCollection<NetworkDevice>> ListAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<NetworkDevice>)devices.ToList());
        public Task ClearAsync(CancellationToken ct) => Task.CompletedTask;
    }

    private sealed class FakeTopologyRepository(IEnumerable<DeviceLink> links) : ITopologyRepository
    {
        public Task ReplaceTopologyAsync(SimulatedScanResult scan, CancellationToken ct) => Task.CompletedTask;
        public Task<IReadOnlyCollection<DeviceInterface>> ListInterfacesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<DeviceInterface>)[]);
        public Task<IReadOnlyCollection<DeviceLink>> ListLinksAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<DeviceLink>)links.ToList());
        public Task<IReadOnlyCollection<LldpNeighbor>> ListNeighborsAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<LldpNeighbor>)[]);
        public Task<IReadOnlyCollection<StpInstance>> ListStpInstancesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<StpInstance>)[]);
        public Task<IReadOnlyCollection<StpPortState>> ListStpPortStatesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<StpPortState>)[]);
        public Task<IReadOnlyCollection<LacpPortChannel>> ListLacpPortChannelsAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<LacpPortChannel>)[]);
        public Task<IReadOnlyCollection<LacpMember>> ListLacpMembersAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<LacpMember>)[]);
        public Task<IReadOnlyCollection<FdbEntry>> ListFdbEntriesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<FdbEntry>)[]);
        public Task<IReadOnlyCollection<ArpEntry>> ListArpEntriesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<ArpEntry>)[]);
        public Task<IReadOnlyCollection<RouteEntry>> ListRouteEntriesAsync(CancellationToken ct) => Task.FromResult((IReadOnlyCollection<RouteEntry>)[]);
        public Task<IReadOnlyCollection<ScanSnapshot>> ListSnapshotsAsync(int take, CancellationToken ct) => Task.FromResult((IReadOnlyCollection<ScanSnapshot>)[]);
        public Task<IReadOnlyCollection<ScanDiffEvent>> ListDiffsAsync(Guid snapshotId, CancellationToken ct) => Task.FromResult((IReadOnlyCollection<ScanDiffEvent>)[]);
    }
}

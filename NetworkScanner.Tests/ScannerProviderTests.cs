using NetworkScanner.Api.Models;
using NetworkScanner.Api.Services;

namespace NetworkScanner.Tests;

public class ScannerProviderTests
{
    [Fact]
    public async Task SimulateAsync_SameSeed_ProducesDeterministicDeviceSet()
    {
        var sut = new ScannerProvider();
        var job = new ScanJob(Guid.NewGuid(), "dev-sim", "10.0.0.0/24", 42, 30, "root", FaultProfile.Medium, ScanJobStatus.Queued, DateTimeOffset.UtcNow, null, null, null);

        var scan1 = await sut.SimulateAsync(job, CancellationToken.None);
        var scan2 = await sut.SimulateAsync(job, CancellationToken.None);

        Assert.Equal(scan1.Devices.Count, scan2.Devices.Count);
        var ordered1 = scan1.Devices.OrderBy(x => x.IpAddress).ToList();
        var ordered2 = scan2.Devices.OrderBy(x => x.IpAddress).ToList();
        for (var i = 0; i < ordered1.Count; i++)
        {
            Assert.Equal(ordered1[i].IpAddress, ordered2[i].IpAddress);
            Assert.Equal(ordered1[i].Type, ordered2[i].Type);
            Assert.Equal(ordered1[i].SnmpReachable, ordered2[i].SnmpReachable);
            Assert.Equal(ordered1[i].SshReachable, ordered2[i].SshReachable);
            Assert.Equal(ordered1[i].LldpEnabled, ordered2[i].LldpEnabled);
        }
    }
}

using Microsoft.Extensions.Options;
using NetworkScanner.Api.Models;
using NetworkScanner.Api.Services;

namespace NetworkScanner.Tests;

public class AlarmRuleEngineTests
{
    [Fact]
    public void Match_UsesConfiguredRules()
    {
        var options = Options.Create(new AlarmRuleOptions
        {
            Rules =
            [
                new AlarmRule { EntityType = "link", ChangeType = "removed", Severity = AlarmSeverity.Critical, MessageTemplate = "x" }
            ]
        });
        var sut = new AlarmRuleEngine(options);
        var diffs = new[]
        {
            new ScanDiffEvent(Guid.NewGuid(), Guid.NewGuid(), "link", "a", "removed", DateTimeOffset.UtcNow, "d"),
            new ScanDiffEvent(Guid.NewGuid(), Guid.NewGuid(), "interface", "b", "updated", DateTimeOffset.UtcNow, "d")
        };

        var matches = sut.Match(diffs);
        var one = Assert.Single(matches);
        Assert.Equal("link", one.Diff.EntityType);
        Assert.Equal(AlarmSeverity.Critical, one.Rule.Severity);
    }
}

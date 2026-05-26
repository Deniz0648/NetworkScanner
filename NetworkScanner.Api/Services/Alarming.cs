using Microsoft.Extensions.Options;
using NetworkScanner.Api.Models;

namespace NetworkScanner.Api.Services;

public sealed class AlarmRuleOptions
{
    public List<AlarmRule> Rules { get; set; } = [];
}

public sealed class AlarmRule
{
    public string EntityType { get; set; } = "link";
    public string ChangeType { get; set; } = "removed";
    public AlarmSeverity Severity { get; set; } = AlarmSeverity.Critical;
    public string MessageTemplate { get; set; } = "Topology {entityType} {changeType}";
}

public interface IAlarmRuleEngine
{
    IReadOnlyCollection<(ScanDiffEvent Diff, AlarmRule Rule)> Match(IEnumerable<ScanDiffEvent> diffs);
}

public sealed class AlarmRuleEngine(IOptions<AlarmRuleOptions> options) : IAlarmRuleEngine
{
    public IReadOnlyCollection<(ScanDiffEvent Diff, AlarmRule Rule)> Match(IEnumerable<ScanDiffEvent> diffs)
    {
        var matches = new List<(ScanDiffEvent, AlarmRule)>();
        foreach (var d in diffs)
        {
            var rule = options.Value.Rules.FirstOrDefault(r =>
                string.Equals(r.EntityType, d.EntityType, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(r.ChangeType, d.ChangeType, StringComparison.OrdinalIgnoreCase));
            if (rule is not null) matches.Add((d, rule));
        }
        return matches;
    }
}

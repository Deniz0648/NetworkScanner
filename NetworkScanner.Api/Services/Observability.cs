using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text;
using Microsoft.EntityFrameworkCore;

namespace NetworkScanner.Api.Services;

public static class ObservabilityMetrics
{
    private static long _totalRequests;
    private static long _scanJobsQueued;
    private static long _scanJobsCompleted;
    private static long _scanJobsFailed;
    private static readonly ConcurrentDictionary<string, long> RequestsByRoute = new();
    private static readonly ConcurrentDictionary<string, long> RequestsByStatus = new();
    private static readonly ConcurrentDictionary<string, (long Count, double TotalMs)> LatencyByRoute = new();

    public static void Track(string route, int statusCode, double elapsedMs)
    {
        Interlocked.Increment(ref _totalRequests);
        RequestsByRoute.AddOrUpdate(route, 1, (_, v) => v + 1);
        RequestsByStatus.AddOrUpdate(statusCode.ToString(), 1, (_, v) => v + 1);
        LatencyByRoute.AddOrUpdate(route, (1, elapsedMs), (_, v) => (v.Count + 1, v.TotalMs + elapsedMs));
    }

    public static string ToPrometheus()
    {
        var sb = new StringBuilder();
        sb.AppendLine("# HELP networkscanner_http_requests_total Total HTTP requests.");
        sb.AppendLine("# TYPE networkscanner_http_requests_total counter");
        sb.AppendLine($"networkscanner_http_requests_total {_totalRequests}");
        sb.AppendLine("# HELP networkscanner_http_requests_by_route_total HTTP requests by route.");
        sb.AppendLine("# TYPE networkscanner_http_requests_by_route_total counter");
        foreach (var kv in RequestsByRoute.OrderBy(x => x.Key))
            sb.AppendLine($"networkscanner_http_requests_by_route_total{{route=\"{Escape(kv.Key)}\"}} {kv.Value}");
        sb.AppendLine("# HELP networkscanner_http_requests_by_status_total HTTP requests by status code.");
        sb.AppendLine("# TYPE networkscanner_http_requests_by_status_total counter");
        foreach (var kv in RequestsByStatus.OrderBy(x => x.Key))
            sb.AppendLine($"networkscanner_http_requests_by_status_total{{status=\"{Escape(kv.Key)}\"}} {kv.Value}");
        sb.AppendLine("# HELP networkscanner_http_request_duration_ms_avg Average request latency in milliseconds by route.");
        sb.AppendLine("# TYPE networkscanner_http_request_duration_ms_avg gauge");
        foreach (var kv in LatencyByRoute.OrderBy(x => x.Key))
        {
            var avg = kv.Value.Count == 0 ? 0 : kv.Value.TotalMs / kv.Value.Count;
            sb.AppendLine($"networkscanner_http_request_duration_ms_avg{{route=\"{Escape(kv.Key)}\"}} {avg:F2}");
        }
        sb.AppendLine("# HELP networkscanner_scan_jobs_queued_total Total queued scan jobs.");
        sb.AppendLine("# TYPE networkscanner_scan_jobs_queued_total counter");
        sb.AppendLine($"networkscanner_scan_jobs_queued_total {_scanJobsQueued}");
        sb.AppendLine("# HELP networkscanner_scan_jobs_completed_total Total completed scan jobs.");
        sb.AppendLine("# TYPE networkscanner_scan_jobs_completed_total counter");
        sb.AppendLine($"networkscanner_scan_jobs_completed_total {_scanJobsCompleted}");
        sb.AppendLine("# HELP networkscanner_scan_jobs_failed_total Total failed scan jobs.");
        sb.AppendLine("# TYPE networkscanner_scan_jobs_failed_total counter");
        sb.AppendLine($"networkscanner_scan_jobs_failed_total {_scanJobsFailed}");
        return sb.ToString();
    }
    public static void ScanQueued() => Interlocked.Increment(ref _scanJobsQueued);
    public static void ScanCompleted() => Interlocked.Increment(ref _scanJobsCompleted);
    public static void ScanFailed() => Interlocked.Increment(ref _scanJobsFailed);

    private static string Escape(string value) => value.Replace("\\", "\\\\").Replace("\"", "\\\"");
}

public static class HealthChecks
{
    public sealed record ReadinessResult(
        string Status,
        DateTimeOffset CheckedAt,
        bool CanConnect,
        int PendingMigrationCount,
        string[] PendingMigrations,
        int DeviceCount,
        int InterfaceCount,
        double ElapsedMs);

    public static async Task<ReadinessResult> DeepCheckAsync(NetworkScannerDbContext db, CancellationToken ct)
    {
        var started = Stopwatch.GetTimestamp();
        var canConnect = await db.Database.CanConnectAsync(ct);
        var pendingMigrations = (await db.Database.GetPendingMigrationsAsync(ct)).ToArray();
        var deviceCount = await db.Devices.CountAsync(ct);
        var interfaceCount = await db.Interfaces.CountAsync(ct);
        var elapsedMs = Stopwatch.GetElapsedTime(started).TotalMilliseconds;
        return new ReadinessResult(
            canConnect ? "ok" : "fail",
            DateTimeOffset.UtcNow,
            canConnect,
            pendingMigrations.Length,
            pendingMigrations,
            deviceCount,
            interfaceCount,
            Math.Round(elapsedMs, 2));
    }
}

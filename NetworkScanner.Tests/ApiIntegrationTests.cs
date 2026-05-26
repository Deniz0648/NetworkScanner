using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace NetworkScanner.Tests;

public class ApiIntegrationTests : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client;

    public ApiIntegrationTests(ApiFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthReady_ReturnsOk()
    {
        var response = await _client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"status\":\"ok\"", body);
    }

    [Fact]
    public async Task Metrics_ReturnsPrometheusText()
    {
        _ = await _client.GetAsync("/health/live");
        var response = await _client.GetAsync("/metrics");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("networkscanner_http_requests_total", body);
        Assert.Contains("networkscanner_http_requests_by_route_total", body);
    }

    [Fact]
    public async Task SecretRotateHook_PersistsStatus()
    {
        var payload = new StringContent("{\"key\":\"DISCOVERY_PASSWORD\"}", System.Text.Encoding.UTF8, "application/json");
        var post = await _client.PostAsync("/api/secrets/rotate-hook", payload);
        Assert.Equal(HttpStatusCode.Accepted, post.StatusCode);
        var get = await _client.GetAsync("/api/secrets/status");
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        var body = await get.Content.ReadAsStringAsync();
        Assert.Contains("DISCOVERY_PASSWORD", body);
    }

    [Fact]
    public async Task SecretsStatus_ReturnsOk()
    {
        var response = await _client.GetAsync("/api/secrets/status");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Alarms_List_ReturnsOk()
    {
        var response = await _client.GetAsync("/api/alarms");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task AlarmAck_AndResolve_ReturnNotFound_ForUnknownId()
    {
        var id = Guid.NewGuid();
        var req = JsonContent.Create(new { actor = "test", note = "n" });

        var ack = await _client.PostAsync($"/api/alarms/{id}/ack", req);
        Assert.Equal(HttpStatusCode.NotFound, ack.StatusCode);

        var resolve = await _client.PostAsync($"/api/alarms/{id}/resolve", JsonContent.Create(new { actor = "test", note = "n" }));
        Assert.Equal(HttpStatusCode.NotFound, resolve.StatusCode);
    }

    [Fact]
    public async Task Scans_Create_ThenGet_ReturnsAccepted_AndThenOk()
    {
        var create = await _client.PostAsync("/api/scans", JsonContent.Create(new
        {
            environment = "dev-sim",
            targetCidr = "10.0.0.0/24",
            seed = 123,
            username = "root",
            faultProfile = "none",
            deviceCount = 8
        }));
        Assert.Equal(HttpStatusCode.Accepted, create.StatusCode);

        var body = await create.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(body);
        var id = doc.RootElement.GetProperty("id").GetGuid();

        var get = await _client.GetAsync($"/api/scans/{id}");
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
    }

    [Fact]
    public async Task Scans_Get_ReturnsNotFound_ForUnknownId()
    {
        var response = await _client.GetAsync($"/api/scans/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task ReadEndpoints_ReturnOk()
    {
        var publicRes = await _client.GetAsync("/api/read/public");
        Assert.Equal(HttpStatusCode.OK, publicRes.StatusCode);

        var adminRes = await _client.GetAsync("/api/read/admin");
        Assert.Equal(HttpStatusCode.OK, adminRes.StatusCode);

        var historyRes = await _client.GetAsync("/api/read/history?take=10");
        Assert.Equal(HttpStatusCode.OK, historyRes.StatusCode);
    }

    [Fact]
    public async Task ReadHistoryBySnapshot_ReturnsOk()
    {
        var history = await _client.GetAsync("/api/read/history?take=1");
        history.EnsureSuccessStatusCode();
        var body = await history.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(body);
        if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
        {
            var snapshotId = doc.RootElement[0].GetProperty("id").GetGuid();
            var response = await _client.GetAsync($"/api/read/history/{snapshotId}");
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return;
        }

        var emptyResponse = await _client.GetAsync($"/api/read/history/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.OK, emptyResponse.StatusCode);
    }

    [Fact]
    public async Task DeleteDevices_ReturnsNoContent()
    {
        var response = await _client.DeleteAsync("/api/devices");
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }
}

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        var dbPath = Path.Combine("C:\\Users\\denizcakmak\\source\\repos\\NetworkScanner\\NetworkScanner.Tests", $"networkscanner-tests-{Guid.NewGuid():N}.db");
        var connection = $"Data Source={dbPath};Mode=ReadWriteCreate;Cache=Shared";
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, config) =>
        {
            var values = new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connection,
                ["Docs:Enabled"] = "false"
            };
            config.AddInMemoryCollection(values);
        });
    }
}

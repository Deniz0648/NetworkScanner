import { fetchAdminTopology } from "../../lib/api/topology-client";
import test from "node:test";
import assert from "node:assert/strict";

test("topology client builds admin query with level/zone/expanded zones", async () => {
  const calls: string[] = [];
  global.fetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return {
      ok: true,
      json: async () => ({
        snapshotId: "s1",
        timestamp: "2026-05-26T10:00:00.000Z",
        level: "L2",
        nodes: [],
        edges: []
      })
    } as Response;
  }) as typeof fetch;

  await fetchAdminTopology({ level: "L2", zoneId: "zone-a", expandedZoneIds: ["zone-a"] });
  assert.ok(calls[0].includes("/api/read/admin"));
  assert.ok(calls[0].includes("level=L2"));
  assert.ok(calls[0].includes("zoneId=zone-a"));
  assert.ok(calls[0].includes("expandedZones=zone-a"));
});

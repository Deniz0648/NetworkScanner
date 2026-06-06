import { mapTopologyToElements } from "../../domain/graph/adapter";
import type { TopologyEdge, TopologyNode } from "../../domain/contracts/topology";
import test from "node:test";
import assert from "node:assert/strict";

const nodes: TopologyNode[] = [
  { id: "site-1", type: "site", label: "Site", siteId: "site-1", zoneId: "zone-root", health: "healthy", alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 }, meta: {} },
  { id: "core-1", type: "core", label: "Core", siteId: "site-1", zoneId: "zone-core", health: "healthy", alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 }, meta: {} },
  { id: "cam-1", type: "camera", label: "Cam", siteId: "site-1", zoneId: "zone-a", health: "healthy", alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 }, meta: {} }
];

const edges: TopologyEdge[] = [
  { id: "e1", source: "site-1", target: "core-1", linkType: "uplink", health: "healthy", status: "up", meta: {} },
  { id: "e2", source: "core-1", target: "cam-1", linkType: "lldp", health: "healthy", status: "up", meta: {} }
];

test("graph adapter hides endpoints on L1", () => {
  const elements = mapTopologyToElements(nodes, edges, "L1");
  const ids = elements.map((e) => String(e.data.id));
  assert.ok(ids.includes("site-1"));
  assert.ok(ids.includes("core-1"));
  assert.ok(!ids.includes("cam-1"));
});

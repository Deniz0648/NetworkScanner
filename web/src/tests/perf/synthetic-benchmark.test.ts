import { mapTopologyToElements } from "../../domain/graph/adapter";
import type { TopologyEdge, TopologyNode } from "../../domain/contracts/topology";
import test from "node:test";
import assert from "node:assert/strict";

function buildDataset(nodeCount: number): { nodes: TopologyNode[]; edges: TopologyEdge[] } {
  const nodes: TopologyNode[] = Array.from({ length: nodeCount }, (_, i) => ({
    id: `n-${i}`,
    type: i % 10 === 0 ? "core" : "access",
    label: `Node ${i}`,
    siteId: "site-1",
    zoneId: "zone-a",
    health: "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 },
    meta: {}
  }));
  const edges: TopologyEdge[] = Array.from({ length: nodeCount - 1 }, (_, i) => ({
    id: `e-${i}`,
    source: `n-${i}`,
    target: `n-${i + 1}`,
    linkType: "uplink",
    health: "healthy",
    status: "up",
    meta: {}
  }));
  return { nodes, edges };
}

test("synthetic benchmark maps 2k and 5k node datasets", () => {
  const t0 = performance.now();
  const ds2k = buildDataset(2000);
  const e2k = mapTopologyToElements(ds2k.nodes, ds2k.edges, "L2");
  const t1 = performance.now();
  const ds5k = buildDataset(5000);
  const e5k = mapTopologyToElements(ds5k.nodes, ds5k.edges, "L2");
  const t2 = performance.now();
  assert.ok(e2k.length > 0);
  assert.ok(e5k.length > e2k.length);
  assert.ok(t1 - t0 < 2000);
  assert.ok(t2 - t1 < 5000);
});

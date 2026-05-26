"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TopologyGraph } from "@/components/topology/topology-graph";
import { TopologyLevel } from "@/domain/graph/adapter";
import { useTopologyRead } from "@/lib/api/topology-hooks";
import { useTopologyUIStore } from "@/store/topology-ui-store";

const levels: TopologyLevel[] = ["L0", "L1", "L2"];

export default function TopologyPage() {
  const [metrics, setMetrics] = useState({ renderMs: 0, nodeCount: 0, edgeCount: 0, fpsEstimate: 0 });
  const selectedNodeId = useTopologyUIStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useTopologyUIStore((s) => s.setSelectedNodeId);
  const searchText = useTopologyUIStore((s) => s.searchText);
  const setSearchText = useTopologyUIStore((s) => s.setSearchText);
  const activeFilters = useTopologyUIStore((s) => s.activeFilters);
  const setActiveFilters = useTopologyUIStore((s) => s.setActiveFilters);

  const currentLevel = (activeFilters[0] as TopologyLevel | undefined) ?? "L1";
  const zoneId = currentLevel === "L2" ? "zone-a" : undefined;
  const { data, isLoading, error } = useTopologyRead(currentLevel, zoneId);

  const selectedNode = useMemo(() => {
    if (!data || !selectedNodeId) return null;
    return data.nodes.find((node) => node.id === selectedNodeId) ?? null;
  }, [data, selectedNodeId]);

  if (isLoading) return <main style={{ padding: 24 }}>Loading topology...</main>;
  if (error || !data) return <main style={{ padding: 24 }}>Topology data failed to load.</main>;

  return (
    <main style={{ padding: 24, display: "grid", gap: 12 }}>
      <header style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Topology</h1>
        <Link href="/" style={{ color: "var(--accent)" }}>
          Dashboard
        </Link>
      </header>

      <section style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {levels.map((level) => (
          <button
            key={level}
            onClick={() => setActiveFilters([level])}
            style={{
              borderRadius: 8,
              border: currentLevel === level ? "2px solid var(--accent)" : "1px solid var(--surface-2)",
              background: "var(--surface)",
              color: "var(--text)",
              padding: "6px 10px"
            }}
          >
            {level}
          </button>
        ))}
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search hostname/ip/id"
          style={{
            minWidth: 260,
            borderRadius: 8,
            border: "1px solid var(--surface-2)",
            background: "var(--surface)",
            color: "var(--text)",
            padding: "8px 10px"
          }}
        />
      </section>

      <TopologyGraph
        nodes={data.nodes}
        edges={data.edges}
        level={currentLevel}
        searchText={searchText}
        onSelectNode={setSelectedNodeId}
        onMetrics={setMetrics}
      />
      <section style={{ background: "var(--surface)", borderRadius: 12, padding: 12, color: "var(--text-muted)" }}>
        Render: {metrics.renderMs.toFixed(1)}ms | Nodes: {metrics.nodeCount} | Edges: {metrics.edgeCount} | FPS(est): {metrics.fpsEstimate}
      </section>

      <section style={{ background: "var(--surface)", borderRadius: 12, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Selected Node</h2>
        {selectedNode ? (
          <pre style={{ margin: 0, color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>
            {JSON.stringify(selectedNode, null, 2)}
          </pre>
        ) : (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>No node selected.</p>
        )}
      </section>
    </main>
  );
}

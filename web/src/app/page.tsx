"use client";

import Link from "next/link";
import { useAlarms, useTopologyRead } from "@/lib/api/topology-hooks";
import { useTopologyUIStore } from "@/store/topology-ui-store";

export default function HomePage() {
  const { data: topology, isLoading: topologyLoading } = useTopologyRead("L0");
  const { data: alarms, isLoading: alarmsLoading } = useAlarms();
  const selectedNodeId = useTopologyUIStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useTopologyUIStore((s) => s.setSelectedNodeId);

  return (
    <main style={{ padding: 24, display: "grid", gap: 16 }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h1>NetworkScanner Topology UI</h1>
        <Link href="/topology" style={{ color: "var(--accent)" }}>
          Open Topology View
        </Link>
      </header>
      <section style={{ background: "var(--surface)", padding: 16, borderRadius: 12 }}>
        <h2 style={{ marginTop: 0 }}>Topology Snapshot</h2>
        {topologyLoading ? <p>Loading...</p> : null}
        {!topologyLoading && topology ? (
          <>
            <p>
              Snapshot: {topology.snapshotId} | Level: {topology.level}
            </p>
            <p>
              Nodes: {topology.nodes.length} | Edges: {topology.edges.length}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {topology.nodes.map((node) => (
                <button
                  key={node.id}
                  onClick={() => setSelectedNodeId(node.id)}
                  style={{
                    borderRadius: 8,
                    border: node.id === selectedNodeId ? "2px solid var(--accent)" : "1px solid var(--surface-2)",
                    background: "transparent",
                    color: "var(--text)",
                    padding: "6px 10px",
                    cursor: "pointer"
                  }}
                >
                  {node.label}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </section>
      <section style={{ background: "var(--surface)", padding: 16, borderRadius: 12 }}>
        <h2 style={{ marginTop: 0 }}>Active Alarms</h2>
        {alarmsLoading ? <p>Loading...</p> : null}
        {!alarmsLoading && alarms ? (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {alarms.alarms.map((alarm) => (
              <li key={alarm.id}>
                {alarm.severity.toUpperCase()} | {alarm.status.toUpperCase()} | {alarm.title}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}

"use client";

import cytoscape, { Core } from "cytoscape";
import coseBilkent from "cytoscape-cose-bilkent";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alarm, TopologyEdge, TopologyNode } from "@/domain/contracts/topology";
import { mapTopologyToElements, TopologyLevel } from "@/domain/graph/adapter";
import { topologyStylesheet } from "@/domain/graph/styles";

cytoscape.use(coseBilkent);

type Props = {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  level: TopologyLevel;
  searchText: string;
  onSelectNode: (nodeId: string | null) => void;
  onSelectNodes?: (nodeIds: string[]) => void;
  onMetrics?: (metrics: { renderMs: number; nodeCount: number; edgeCount: number; fpsEstimate: number }) => void;
  onPersistNodePosition?: (id: string, x: number, y: number) => void;
  persistedNodePositions?: Record<string, { x: number; y: number }>;
  focusMode?: "none" | "path_trace" | "impact_radius";
  focusAnchorNodeId?: string | null;
  onFocusStats?: (stats: { orphanNodeIds: string[]; downstreamNodeIds: string[] }) => void;
  fitSelected?: boolean;
  alarms?: Alarm[];
  diffHighlight?: { addedNodeIds: string[]; updatedNodeIds: string[]; removedNodeIds: string[] };
};

export function TopologyGraph({
  nodes,
  edges,
  level,
  searchText,
  onSelectNode,
  onSelectNodes,
  onMetrics,
  onPersistNodePosition,
  persistedNodePositions,
  focusMode = "none",
  focusAnchorNodeId = null,
  onFocusStats,
  fitSelected = false,
  alarms = [],
  diffHighlight
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const hasInitialLayoutRef = useRef(false);
  const [hoveredLabel, setHoveredLabel] = useState<string>("");
  const [layoutMode, setLayoutMode] = useState<"hierarchical" | "force">("hierarchical");

  const runHierarchicalLayout = () => {
    const cy = cyRef.current;
    if (!cy) return;
    const roots = cy
      .nodes()
      .filter((n) => {
        const t = String(n.data("type") ?? "");
        return t === "backbone" || t === "router" || t === "firewall";
      })
      .map((n) => n.id());

    cy.layout({
      name: "breadthfirst",
      directed: true,
      circle: false,
      grid: false,
      fit: true,
      padding: 36,
      spacingFactor: 1.3,
      avoidOverlap: true,
      roots: roots.length > 0 ? roots : undefined
    } as never).run();
  };

  const elements = useMemo(() => mapTopologyToElements(nodes, edges, level), [nodes, edges, level]);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      style: topologyStylesheet as never,
      layout: { name: "cose-bilkent", fit: true, padding: 36 } as never,
      wheelSensitivity: 0.2,
      boxSelectionEnabled: true
    });

    cyRef.current = cy;
    cy.on("tap", "node", (event) => {
      const id = event.target.id();
      onSelectNode(id);
    });
    cy.on("select unselect", "node", () => {
      const ids = cy.$("node:selected").map((n) => n.id());
      onSelectNodes?.(ids);
    });

    cy.on("tap", (event) => {
      if (event.target === cy) {
        onSelectNode(null);
      }
    });

    cy.on("mouseover", "node", (event) => {
      const node = event.target;
      const label = String(node.data("label") ?? "");
      const health = String(node.data("health") ?? "unknown");
      const type = String(node.data("type") ?? "unknown");
      setHoveredLabel(`${label} | ${type} | ${health}`);
    });

    cy.on("mouseout", "node", () => {
      setHoveredLabel("");
    });
    cy.on("dragfree", "node", (event) => {
      const node = event.target;
      const pos = node.position();
      onPersistNodePosition?.(node.id(), pos.x, pos.y);
    });

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [onSelectNode, onSelectNodes, onPersistNodePosition]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const start = performance.now();
    const existingNodeIds = new Set(cy.nodes().map((n) => n.id()));
    const existingEdgeIds = new Set(cy.edges().map((e) => e.id()));
    const nextNodeIds = new Set(elements.filter((e) => !("source" in e.data)).map((e) => String(e.data.id)));
    const nextEdgeIds = new Set(elements.filter((e) => "source" in e.data).map((e) => String(e.data.id)));

    cy.batch(() => {
      cy.nodes().forEach((n) => {
        if (!nextNodeIds.has(n.id())) n.remove();
      });
      cy.edges().forEach((e) => {
        if (!nextEdgeIds.has(e.id())) e.remove();
      });
      const toAdd = elements.filter((el) => {
        const id = String(el.data.id);
        return "source" in el.data ? !existingEdgeIds.has(id) : !existingNodeIds.has(id);
      });
      if (toAdd.length > 0) cy.add(toAdd as never);
      elements.forEach((el) => {
        const id = String(el.data.id);
        const target = "source" in el.data ? cy.getElementById(id) : cy.getElementById(id);
        if (target.nonempty()) target.data(el.data);
      });
    });
    if (!hasInitialLayoutRef.current) {
      if (layoutMode === "hierarchical") runHierarchicalLayout();
      else cy.layout({ name: "cose-bilkent", fit: true, padding: 36 } as never).run();
      hasInitialLayoutRef.current = true;
    } else {
      // Avoid expensive full re-layout on every realtime update.
      cy.layout({ name: "preset", fit: false } as never).run();
    }
    const end = performance.now();
    const renderMs = end - start;
    const fpsEstimate = Math.max(1, Math.min(60, Math.round(1000 / Math.max(16, renderMs))));
    onMetrics?.({ renderMs, nodeCount: cy.nodes().length, edgeCount: cy.edges().length, fpsEstimate });
  }, [elements, onMetrics, layoutMode]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !persistedNodePositions) return;
    cy.batch(() => {
      Object.entries(persistedNodePositions).forEach(([id, pos]) => {
        const node = cy.getElementById(id);
        if (node.nonempty()) node.position(pos);
      });
    });
  }, [persistedNodePositions, elements]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    const query = searchText.trim().toLowerCase();
    cy.elements().removeClass("is-dimmed").removeClass("is-focused");

    if (!query) return;

    const matches = cy.nodes().filter((node) => {
      const label = String(node.data("label") ?? "").toLowerCase();
      return label.includes(query) || node.id().toLowerCase().includes(query);
    });

    cy.elements().addClass("is-dimmed");
    matches.removeClass("is-dimmed").addClass("is-focused");

    if (matches.length > 0) {
      cy.fit(matches, 80);
    }
  }, [searchText]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const z = cy.zoom();
    const showLabels = z >= 0.9;
    cy.style().selector("node").style("label", showLabels ? "data(label)" : "").update();
  }, [searchText, elements]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().removeClass("alarm-critical alarm-major alarm-minor alarm-warning alarm-info alarm-resolved");
    alarms.forEach((alarm) => {
      const node = cy.getElementById(alarm.nodeId);
      if (node.nonempty()) {
        node.addClass(`alarm-${alarm.severity}`);
        if (alarm.status === "resolved") node.addClass("alarm-resolved");
      }
    });
  }, [alarms, elements]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().removeClass("diff-added diff-updated diff-removed");
    if (!diffHighlight) return;
    diffHighlight.addedNodeIds.forEach((id) => cy.getElementById(id).addClass("diff-added"));
    diffHighlight.updatedNodeIds.forEach((id) => cy.getElementById(id).addClass("diff-updated"));
    diffHighlight.removedNodeIds.forEach((id) => cy.getElementById(id).addClass("diff-removed"));
  }, [diffHighlight, elements]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !focusAnchorNodeId) return;
    const anchor = cy.getElementById(focusAnchorNodeId);
    if (anchor.empty()) return;
    cy.elements().removeClass("is-focused").removeClass("is-dimmed");
    const downstream = anchor.successors("node");
    const incoming = anchor.predecessors("node");
    const neighborhood = anchor.closedNeighborhood().add(downstream).add(incoming);
    if (focusMode === "path_trace") {
      cy.elements().addClass("is-dimmed");
      neighborhood.removeClass("is-dimmed").addClass("is-focused");
      cy.fit(neighborhood, 70);
    } else if (focusMode === "impact_radius") {
      const impacted = anchor.closedNeighborhood().add(anchor.successors()).add(anchor.predecessors());
      cy.elements().addClass("is-dimmed");
      impacted.removeClass("is-dimmed").addClass("is-focused");
      cy.fit(impacted, 70);
    }
    const orphanNodeIds = cy.nodes().filter((n) => n.connectedEdges().length === 0).map((n) => n.id());
    const downstreamNodeIds = downstream.map((n) => n.id());
    onFocusStats?.({ orphanNodeIds, downstreamNodeIds });
  }, [focusMode, focusAnchorNodeId, onFocusStats]);

  useEffect(() => {
    if (!fitSelected) return;
    const cy = cyRef.current;
    if (!cy || !focusAnchorNodeId) return;
    const selected = cy.getElementById(focusAnchorNodeId);
    if (selected.nonempty()) cy.fit(selected.closedNeighborhood(), 90);
  }, [fitSelected, focusAnchorNodeId]);

  return (
    <section style={{ background: "var(--surface)", borderRadius: 12, overflow: "hidden" }}>
      <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--surface-2)", color: "var(--text-muted)", fontSize: 12 }}>
        {hoveredLabel ? `Uzeri: ${hoveredLabel}` : "Detay icin dugum uzerine gel"}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 10px", borderBottom: "1px solid var(--surface-2)" }}>
        <button onClick={() => cyRef.current?.fit(undefined, 60)}>Sigdir</button>
        <button onClick={() => { const cy = cyRef.current; if (!cy) return; cy.zoom(Math.min(3, cy.zoom() + 0.12)); }}>+</button>
        <button onClick={() => { const cy = cyRef.current; if (!cy) return; cy.zoom(Math.max(0.2, cy.zoom() - 0.12)); }}>-</button>
        <button onClick={() => { const cy = cyRef.current; if (!cy) return; cy.center(); cy.zoom(1); }}>Sifirla</button>
        <select
          value={layoutMode}
          onChange={(e) => {
            const next = e.target.value as "hierarchical" | "force";
            setLayoutMode(next);
            const cy = cyRef.current;
            if (!cy) return;
            if (next === "hierarchical") runHierarchicalLayout();
            else cy.layout({ name: "cose-bilkent", fit: true, padding: 36 } as never).run();
          }}
        >
          <option value="hierarchical">Hiyerarsik</option>
          <option value="force">Serbest</option>
        </select>
      </div>
      <div style={{ padding: 8 }}>
        <div ref={containerRef} style={{ width: "100%", height: 600, borderRadius: 8 }} />
      </div>
    </section>
  );
}

"use client";

import cytoscape, { Core } from "cytoscape";
import coseBilkent from "cytoscape-cose-bilkent";
import { useEffect, useMemo, useRef, useState } from "react";
import { TopologyEdge, TopologyNode } from "@/domain/contracts/topology";
import { mapTopologyToElements, TopologyLevel } from "@/domain/graph/adapter";
import { topologyStylesheet } from "@/domain/graph/styles";

cytoscape.use(coseBilkent);

type Props = {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  level: TopologyLevel;
  searchText: string;
  onSelectNode: (nodeId: string | null) => void;
  onMetrics?: (metrics: { renderMs: number; nodeCount: number; edgeCount: number; fpsEstimate: number }) => void;
};

export function TopologyGraph({ nodes, edges, level, searchText, onSelectNode, onMetrics }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string>("");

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
      wheelSensitivity: 0.2
    });

    cyRef.current = cy;

    cy.on("tap", "node", (event) => {
      const id = event.target.id();
      onSelectNode(id);
    });

    cy.on("tap", (event) => {
      if (event.target === cy) {
        onSelectNode(null);
      }
    });

    cy.on("mouseover", "node", (event) => {
      setHoveredLabel(event.target.data("label") as string);
    });

    cy.on("mouseout", "node", () => {
      setHoveredLabel("");
    });

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [onSelectNode]);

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
    });
    cy.layout({ name: "cose-bilkent", fit: true, padding: 36 } as never).run();
    const end = performance.now();
    const renderMs = end - start;
    const fpsEstimate = Math.max(1, Math.min(60, Math.round(1000 / Math.max(16, renderMs))));
    onMetrics?.({ renderMs, nodeCount: cy.nodes().length, edgeCount: cy.edges().length, fpsEstimate });
  }, [elements, onMetrics]);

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

  return (
    <section style={{ background: "var(--surface)", borderRadius: 12, overflow: "hidden" }}>
      <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--surface-2)", color: "var(--text-muted)", fontSize: 12 }}>
        {hoveredLabel ? `Hover: ${hoveredLabel}` : "Hover a node for detail"}
      </div>
      <div ref={containerRef} style={{ width: "100%", height: 600 }} />
    </section>
  );
}

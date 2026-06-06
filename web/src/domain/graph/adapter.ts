import { TopologyEdge, TopologyNode } from "@/domain/contracts/topology";

export type TopologyLevel = "L0" | "L1" | "L2";

export type CytoscapeElement = {
  data: Record<string, unknown>;
  classes?: string;
};

function isNodeVisible(node: TopologyNode, level: TopologyLevel) {
  if (level === "L0") {
    return node.type === "backbone" || node.type === "router" || node.type === "firewall";
  }
  if (level === "L1") {
    return node.type !== "camera";
  }
  return true;
}

export function mapTopologyToElements(nodes: TopologyNode[], edges: TopologyEdge[], level: TopologyLevel): CytoscapeElement[] {
  const visibleNodes = nodes.filter((node) => isNodeVisible(node, level));
  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));

  const nodeElements: CytoscapeElement[] = visibleNodes.map((node) => ({
    data: {
      id: node.id,
      label: node.label,
      type: node.type,
      health: node.health,
      zoneId: node.zoneId,
      siteId: node.siteId
    },
    classes: `node-${node.type} health-${node.health}`
  }));

  const edgeElements: CytoscapeElement[] = edges
    .filter((edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target))
    .map((edge) => ({
      data: {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        linkType: edge.linkType,
        status: edge.status,
        health: edge.health
      },
      classes: `edge-${edge.linkType} health-${edge.health}`
    }));

  return [...nodeElements, ...edgeElements];
}

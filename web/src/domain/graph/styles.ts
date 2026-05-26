export const topologyStylesheet = [
  {
    selector: "node",
    style: {
      label: "data(label)",
      "font-size": 11,
      color: "#e5e7eb",
      "text-valign": "bottom",
      "text-margin-y": 8,
      "background-color": "#334155",
      width: 24,
      height: 24
    }
  },
  { selector: ".node-site", style: { shape: "round-rectangle", width: 40, height: 28 } },
  { selector: ".node-zone", style: { shape: "round-tag", width: 34, height: 24 } },
  { selector: ".node-core", style: { shape: "diamond", width: 28, height: 28 } },
  { selector: ".node-distribution", style: { shape: "hexagon" } },
  { selector: ".node-access", style: { shape: "rectangle" } },
  { selector: ".node-camera", style: { shape: "ellipse", width: 16, height: 16 } },
  { selector: ".node-pc", style: { shape: "ellipse", width: 16, height: 16 } },
  { selector: ".health-healthy", style: { "background-color": "#16a34a", "line-color": "#16a34a", "target-arrow-color": "#16a34a" } },
  { selector: ".health-degraded", style: { "background-color": "#f59e0b", "line-color": "#f59e0b", "target-arrow-color": "#f59e0b" } },
  { selector: ".health-down", style: { "background-color": "#dc2626", "line-color": "#dc2626", "target-arrow-color": "#dc2626" } },
  { selector: ".health-unknown", style: { "background-color": "#64748b", "line-color": "#64748b", "target-arrow-color": "#64748b" } },
  { selector: "edge", style: { width: 2, "curve-style": "bezier", "target-arrow-shape": "triangle" } },
  { selector: ".edge-uplink", style: { "line-style": "solid" } },
  { selector: ".edge-downlink", style: { "line-style": "dashed" } },
  { selector: ".edge-lldp", style: { "line-style": "dotted" } },
  { selector: ".edge-lacp", style: { width: 4 } },
  { selector: ".edge-stp", style: { "target-arrow-shape": "vee" } },
  { selector: ".is-dimmed", style: { opacity: 0.2 } },
  { selector: ".is-focused", style: { opacity: 1, "border-width": 2, "border-color": "#22d3ee" } }
];

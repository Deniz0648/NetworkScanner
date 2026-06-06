import { NextResponse } from "next/server";
import { AdminReadResponseSchema } from "@/domain/contracts/topology";
import { parseApiResponse } from "@/lib/api-parse";

const allNodes = [
  {
    id: "site-1",
    type: "site",
    label: "Factory A",
    siteId: "site-1",
    zoneId: "zone-root",
    health: "healthy",
    alarmSummary: { critical: 0, major: 1, minor: 2, warning: 3, info: 4 },
    meta: { country: "TR", vendor: "Cisco", vrf: "core", ip: "10.0.0.10", mac: "00:11:22:33:44:55", serial: "SITE-001" }
  },
  {
    id: "zone-core",
    type: "zone",
    label: "Core Zone",
    siteId: "site-1",
    zoneId: "zone-core",
    health: "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 0, warning: 1, info: 0 },
    meta: { vendor: "Cisco", vrf: "core", ip: "10.0.0.20", mac: "00:11:22:33:44:66", serial: "ZONE-CORE-01" }
  },
  {
    id: "core-1",
    type: "core",
    label: "Core Switch 1",
    siteId: "site-1",
    zoneId: "zone-core",
    health: "degraded",
    alarmSummary: { critical: 0, major: 1, minor: 0, warning: 0, info: 0 },
    meta: { mgmtIp: "10.0.0.1", vendor: "Cisco", vrf: "core", ip: "10.0.0.1", mac: "00:11:22:33:44:77", serial: "CORE-001" }
  },
  {
    id: "dist-1",
    type: "distribution",
    label: "Distribution 1",
    siteId: "site-1",
    zoneId: "zone-a",
    health: "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 1, warning: 0, info: 0 },
    meta: { vendor: "Aruba", vrf: "plant", ip: "10.0.10.1", mac: "00:11:22:33:44:88", serial: "DIST-001" }
  },
  {
    id: "access-1",
    type: "access",
    label: "Access SW 1",
    siteId: "site-1",
    zoneId: "zone-a",
    health: "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 },
    meta: { vendor: "Aruba", vrf: "plant", ip: "10.0.10.11", mac: "00:11:22:33:44:99", serial: "ACCESS-001" }
  },
  {
    id: "cam-1",
    type: "camera",
    label: "Camera 1",
    siteId: "site-1",
    zoneId: "zone-a",
    health: "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 },
    meta: { vendor: "Hikvision", vrf: "camera", ip: "10.0.20.11", mac: "00:11:22:33:44:AA", serial: "CAM-001" }
  }
];

const allEdges = [
  { id: "edge-site-zonecore", source: "site-1", target: "zone-core", linkType: "uplink", health: "healthy", status: "up", meta: {} },
  { id: "edge-zonecore-core1", source: "zone-core", target: "core-1", linkType: "uplink", health: "healthy", status: "up", meta: {} },
  { id: "edge-core-dist1", source: "core-1", target: "dist-1", linkType: "uplink", health: "healthy", status: "up", meta: {} },
  { id: "edge-dist-access1", source: "dist-1", target: "access-1", linkType: "downlink", health: "healthy", status: "up", meta: {} },
  { id: "edge-access-cam1", source: "access-1", target: "cam-1", linkType: "lldp", health: "healthy", status: "up", meta: {} }
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const level = (searchParams.get("level") ?? "L0") as "L0" | "L1" | "L2";
  const zoneId = searchParams.get("zoneId");
  const expandedZones = new Set((searchParams.get("expandedZones") ?? "").split(",").filter(Boolean));
  const endpointTypes = new Set(["camera", "pc"]);
  const payload = {
    snapshotId: "snap-2026-05-26T08:45:00Z",
    timestamp: "2026-05-26T08:45:00.000Z",
    level,
    nodes:
      level === "L0"
        ? allNodes.filter((n) => n.type === "site" || n.type === "zone")
        : level === "L1"
          ? allNodes.filter((n) => !endpointTypes.has(n.type))
          : allNodes.filter(
              (n) =>
                !zoneId ||
                n.zoneId === zoneId ||
                n.type === "site" ||
                n.type === "core" ||
                (!endpointTypes.has(n.type) || expandedZones.has(n.zoneId))
            ),
    edges: allEdges
  };

  const data = parseApiResponse(AdminReadResponseSchema, payload);
  return NextResponse.json(data);
}

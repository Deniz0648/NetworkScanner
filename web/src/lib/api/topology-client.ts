import {
  AdminReadRawResponseSchema,
  AdminReadResponseSchema,
  AlarmsResponseSchema,
  HistoryReadResponseSchema,
  TOPOLOGY_API_ENDPOINTS
} from "@/domain/contracts/topology";
import { getJson } from "@/lib/api/http-client";
import { z } from "zod";

export async function fetchAdminTopology(params?: { level?: "L0" | "L1" | "L2"; zoneId?: string; expandedZoneIds?: string[] }) {
  const qs = new URLSearchParams();
  if (params?.level) qs.set("level", params.level);
  if (params?.zoneId) qs.set("zoneId", params.zoneId);
  if (params?.expandedZoneIds?.length) qs.set("expandedZones", params.expandedZoneIds.join(","));
  const raw = await getJson(`${TOPOLOGY_API_ENDPOINTS.adminRead}${qs.size ? `?${qs.toString()}` : ""}`, AdminReadRawResponseSchema);
  return normalizeAdminRaw(raw, params?.level ?? "L0");
}

export function normalizeAdminRaw(raw: z.output<typeof AdminReadRawResponseSchema>, level: "L0" | "L1" | "L2" = "L0") {
  const nodes = raw.devices.map((d) => ({
    id: d.id,
    type: mapDeviceType(String(d.type)),
    label: `${d.vendor} ${d.model}`,
    siteId: d.siteCode,
    zoneId: `${d.building}-${d.floor}`,
    health: d.issues.length > 0 ? "degraded" : "healthy",
    alarmSummary: { critical: 0, major: 0, minor: 0, warning: 0, info: 0 },
    meta: { ip: d.ipAddress, mac: d.macAddress, serial: d.serialNumber, vendor: d.vendor, vrf: d.vrfName }
  }));
  const edges = raw.links.map((l) => ({
    id: l.id,
    source: l.sourceDeviceId,
    target: l.targetDeviceId,
    linkType: "uplink" as const,
    health: "healthy" as const,
    status: "up" as const,
    meta: { protocol: l.discoveryProtocol }
  }));
  return AdminReadResponseSchema.parse({
    snapshotId: `admin-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level,
    nodes,
    edges
  });
}

export async function fetchHistorySnapshot() {
  const snapshots = await getJson(TOPOLOGY_API_ENDPOINTS.historyRead, HistoryReadResponseSchema);
  return snapshots;
}

export async function fetchAlarms() {
  const raw = await getJson(
    TOPOLOGY_API_ENDPOINTS.alarms,
    z.array(
      z.object({
        id: z.string().uuid(),
        entityId: z.string(),
        message: z.string(),
        severity: z.enum(["Info", "Warning", "Critical"]),
        status: z.enum(["Open", "Acknowledged", "Resolved"]),
        openedAt: z.string().datetime(),
        resolvedAt: z.string().datetime().nullable().optional()
      })
    )
  );
  return AlarmsResponseSchema.parse({
    alarms: raw.map((a) => ({
      id: a.id,
      nodeId: a.entityId,
      title: a.message,
      severity: a.severity.toLowerCase() as "critical" | "warning" | "info",
      status: a.status.toLowerCase() as "open" | "acknowledged" | "resolved",
      startedAt: a.openedAt,
      updatedAt: a.resolvedAt ?? a.openedAt
    }))
  });
}

export async function createScanJob() {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5016";
  const response = await fetch(`${base}/api/scans`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      environment: "factory",
      targetCidr: "10.0.0.0/24",
      seed: 42,
      username: "root",
      faultProfile: "none",
      deviceCount: 500
    })
  });
  if (!response.ok) throw new Error(`scan create failed: ${response.status}`);
  return (await response.json()) as { id: string; status: string };
}

export async function fetchScanJob(id: string) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5016";
  const response = await fetch(`${base}/api/scans/${id}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`scan fetch failed: ${response.status}`);
  return (await response.json()) as { id: string; status: string; error?: string | null };
}

function mapDeviceType(t: string) {
  const numeric = Number(t);
  if (!Number.isNaN(numeric)) {
    switch (numeric) {
      case 3: return "backbone";
      case 4: return "router";
      case 5: return "firewall";
      case 6: return "ap";
      case 7: return "loadbalancer";
      case 8: return "camera";
      default: return "switch";
    }
  }
  const v = t.toLowerCase();
  if (v.includes("router")) return "router";
  if (v.includes("backbone")) return "backbone";
  if (v.includes("firewall")) return "firewall";
  if (v.includes("accesspoint")) return "ap";
  if (v.includes("loadbalancer")) return "loadbalancer";
  if (v.includes("camera")) return "camera";
  return "switch";
}

import { z } from "zod";

export const TOPOLOGY_API_ENDPOINTS = {
  adminRead: "/api/read/admin",
  historyRead: "/api/read/history",
  alarms: "/api/alarms",
  historyDiff: "/api/read/history"
} as const;

export const TOPOLOGY_LEVELS = ["L0", "L1", "L2"] as const;

export const NodeTypeSchema = z.enum([
  "router",
  "switch",
  "backbone",
  "firewall",
  "ap",
  "loadbalancer",
  "camera",
  "server"
]);

export const HealthSchema = z.enum(["healthy", "degraded", "down", "unknown"]);
export const AlarmSeveritySchema = z.enum(["critical", "warning", "info"]);
export const AlarmStatusSchema = z.enum(["open", "acknowledged", "resolved"]);

export const TopologyNodeSchema = z.object({
  id: z.string().min(1),
  type: NodeTypeSchema,
  label: z.string().min(1),
  siteId: z.string().min(1),
  zoneId: z.string().min(1),
  health: HealthSchema,
  alarmSummary: z.object({
    critical: z.number().int().nonnegative(),
    major: z.number().int().nonnegative(),
    minor: z.number().int().nonnegative(),
    warning: z.number().int().nonnegative(),
    info: z.number().int().nonnegative()
  }),
  meta: z.record(z.string(), z.unknown()).default({})
});

export const TopologyFilterSchema = z.object({
  deviceTypes: z.array(NodeTypeSchema).default([]),
  vendors: z.array(z.string()).default([]),
  siteIds: z.array(z.string()).default([]),
  vrfs: z.array(z.string()).default([]),
  health: z.array(HealthSchema).default([]),
  alarmSeverities: z.array(AlarmSeveritySchema).default([])
});

export const LinkTypeSchema = z.enum(["uplink", "downlink", "lldp", "lacp", "stp"]);

export const TopologyEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  linkType: LinkTypeSchema,
  health: HealthSchema,
  status: z.enum(["up", "down", "blocked", "unknown"]),
  meta: z.record(z.string(), z.unknown()).default({})
});

export const AlarmSchema = z.object({
  id: z.string().min(1),
  nodeId: z.string().min(1),
  title: z.string().min(1),
  severity: AlarmSeveritySchema,
  status: AlarmStatusSchema,
  startedAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const AdminReadResponseSchema = z.object({
  snapshotId: z.string().min(1),
  timestamp: z.string().datetime(),
  level: z.enum(TOPOLOGY_LEVELS),
  nodes: z.array(TopologyNodeSchema),
  edges: z.array(TopologyEdgeSchema)
});

export const HistoryReadResponseSchema = z.object({
  snapshots: z
    .array(
      z.object({
        id: z.string().uuid(),
        createdAt: z.string().datetime(),
        environment: z.string(),
        targetCidr: z.string(),
        deviceCount: z.number().int(),
        interfaceCount: z.number().int(),
        linkCount: z.number().int()
      })
    )
    .default([])
});

export const AlarmsResponseSchema = z.object({
  alarms: z.array(AlarmSchema).default([])
});

export const AdminReadRawResponseSchema = z.object({
  devices: z.array(
    z.object({
      id: z.string().uuid(),
      vendor: z.string(),
      model: z.string(),
      type: z.union([z.string(), z.number().int()]),
      ipAddress: z.string(),
      macAddress: z.string(),
      serialNumber: z.string(),
      discoveredAt: z.string(),
      siteCode: z.string(),
      building: z.string(),
      floor: z.string(),
      vrfName: z.string(),
      issues: z.array(z.string()).default([])
    })
  ),
  links: z
    .array(
      z.object({
        id: z.string().uuid(),
        sourceDeviceId: z.string().uuid(),
        targetDeviceId: z.string().uuid(),
        discoveryProtocol: z.string()
      })
    )
    .default([])
});

export type TopologyNode = z.infer<typeof TopologyNodeSchema>;
export type TopologyEdge = z.infer<typeof TopologyEdgeSchema>;
export type Alarm = z.infer<typeof AlarmSchema>;

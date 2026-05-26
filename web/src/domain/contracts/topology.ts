import { z } from "zod";

export const NodeTypeSchema = z.enum([
  "site",
  "zone",
  "core",
  "distribution",
  "access",
  "camera",
  "pc",
  "server"
]);

export const HealthSchema = z.enum(["healthy", "degraded", "down", "unknown"]);
export const AlarmSeveritySchema = z.enum(["critical", "major", "minor", "warning", "info"]);
export const AlarmStatusSchema = z.enum(["active", "acknowledged", "resolved"]);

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
  level: z.enum(["L0", "L1", "L2"]),
  nodes: z.array(TopologyNodeSchema),
  edges: z.array(TopologyEdgeSchema)
});

export const HistoryReadResponseSchema = z.object({
  snapshotId: z.string().min(1),
  previousSnapshotId: z.string().min(1).nullable(),
  timestamp: z.string().datetime(),
  addedNodeIds: z.array(z.string()),
  removedNodeIds: z.array(z.string()),
  updatedNodeIds: z.array(z.string()),
  addedEdgeIds: z.array(z.string()),
  removedEdgeIds: z.array(z.string()),
  updatedEdgeIds: z.array(z.string())
});

export const AlarmsResponseSchema = z.object({
  timestamp: z.string().datetime(),
  alarms: z.array(AlarmSchema)
});

export type TopologyNode = z.infer<typeof TopologyNodeSchema>;
export type TopologyEdge = z.infer<typeof TopologyEdgeSchema>;
export type Alarm = z.infer<typeof AlarmSchema>;
import { AlarmSeveritySchema, AlarmStatusSchema } from "@/domain/contracts/topology";

export const ALARM_SEVERITY_STYLE: Record<
  (typeof AlarmSeveritySchema)["_type"],
  { color: string; icon: string }
> = {
  critical: { color: "#dc2626", icon: "octagon-alert" },
  warning: { color: "#2563eb", icon: "alert-circle" },
  info: { color: "#0891b2", icon: "info" }
};

export const ALARM_STATUS_STYLE: Record<
  (typeof AlarmStatusSchema)["_type"],
  { opacity: number; badge: string }
> = {
  open: { opacity: 1, badge: "OPEN" },
  acknowledged: { opacity: 0.75, badge: "ACK" },
  resolved: { opacity: 0.45, badge: "RESOLVED" }
};

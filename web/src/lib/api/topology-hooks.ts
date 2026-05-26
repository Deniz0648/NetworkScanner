"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAdminTopology, fetchAlarms, fetchHistorySnapshot } from "@/lib/api/topology-client";

export function useTopologyRead(level: "L0" | "L1" | "L2", zoneId?: string) {
  return useQuery({
    queryKey: ["topology", "admin", level, zoneId ?? ""],
    queryFn: () => fetchAdminTopology({ level, zoneId })
  });
}

export function useTopologyHistory() {
  return useQuery({ queryKey: ["topology", "history"], queryFn: fetchHistorySnapshot });
}

export function useAlarms() {
  return useQuery({ queryKey: ["topology", "alarms"], queryFn: fetchAlarms });
}

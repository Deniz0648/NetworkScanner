import {
  AdminReadResponseSchema,
  AlarmsResponseSchema,
  HistoryReadResponseSchema
} from "@/domain/contracts/topology";
import { parseApiResponse } from "@/lib/api-parse";

async function getJson<T>(input: RequestInfo | URL): Promise<T> {
  const response = await fetch(input, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function fetchAdminTopology(params?: { level?: "L0" | "L1" | "L2"; zoneId?: string }) {
  const qs = new URLSearchParams();
  if (params?.level) qs.set("level", params.level);
  if (params?.zoneId) qs.set("zoneId", params.zoneId);
  const payload = await getJson<unknown>(`/api/read/admin${qs.size ? `?${qs.toString()}` : ""}`);
  return parseApiResponse(AdminReadResponseSchema, payload);
}

export async function fetchHistorySnapshot() {
  const payload = await getJson<unknown>("/api/read/history");
  return parseApiResponse(HistoryReadResponseSchema, payload);
}

export async function fetchAlarms() {
  const payload = await getJson<unknown>("/api/alarms");
  return parseApiResponse(AlarmsResponseSchema, payload);
}

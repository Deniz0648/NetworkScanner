import { NextResponse } from "next/server";
import { AlarmsResponseSchema } from "@/domain/contracts/topology";
import { parseApiResponse } from "@/lib/api-parse";

export async function GET() {
  const payload = {
    timestamp: "2026-05-26T08:45:00.000Z",
    alarms: [
      {
        id: "alm-001",
        nodeId: "core-1",
        title: "SNMP timeout",
        severity: "major",
        status: "active",
        startedAt: "2026-05-26T08:40:10.000Z",
        updatedAt: "2026-05-26T08:44:59.000Z"
      },
      {
        id: "alm-002",
        nodeId: "access-sw-8",
        title: "LLDP disabled",
        severity: "minor",
        status: "acknowledged",
        startedAt: "2026-05-26T08:31:00.000Z",
        updatedAt: "2026-05-26T08:42:02.000Z"
      }
    ]
  };

  const data = parseApiResponse(AlarmsResponseSchema, payload);
  return NextResponse.json(data);
}
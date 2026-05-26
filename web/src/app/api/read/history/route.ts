import { NextResponse } from "next/server";
import { HistoryReadResponseSchema } from "@/domain/contracts/topology";
import { parseApiResponse } from "@/lib/api-parse";

export async function GET() {
  const payload = {
    snapshotId: "snap-2026-05-26T08:45:00Z",
    previousSnapshotId: "snap-2026-05-26T08:40:00Z",
    timestamp: "2026-05-26T08:45:00.000Z",
    addedNodeIds: ["access-sw-22"],
    removedNodeIds: [],
    updatedNodeIds: ["core-1"],
    addedEdgeIds: ["edge-core-access22"],
    removedEdgeIds: [],
    updatedEdgeIds: ["edge-site-core-1"]
  };

  const data = parseApiResponse(HistoryReadResponseSchema, payload);
  return NextResponse.json(data);
}
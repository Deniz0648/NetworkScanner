import { NextResponse } from "next/server";

type TelemetryPayload = {
  events?: unknown[];
};

export async function POST(request: Request) {
  const payload = (await request.json()) as TelemetryPayload;
  const count = Array.isArray(payload.events) ? payload.events.length : 0;
  return NextResponse.json({ accepted: true, count, timestamp: new Date().toISOString() });
}

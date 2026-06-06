export type FrontendTelemetryEvent =
  | { type: "render_metrics"; renderMs: number; nodeCount: number; edgeCount: number; fpsEstimate: number; frameDropRatio: number; timestamp: string }
  | { type: "interaction"; name: string; value?: string; timestamp: string }
  | { type: "runtime_error"; message: string; stack?: string; timestamp: string };

const eventBuffer: FrontendTelemetryEvent[] = [];
const outboundQueue: FrontendTelemetryEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lastRenderMetricTs = 0;

export function trackEvent(event: FrontendTelemetryEvent) {
  if (event.type === "render_metrics") {
    const now = Date.now();
    if (now - lastRenderMetricTs < 2000) return;
    lastRenderMetricTs = now;
  }
  eventBuffer.push(event);
  if (eventBuffer.length > 300) eventBuffer.shift();
  outboundQueue.push(event);
  scheduleFlush();
}

export function getTelemetrySnapshot() {
  return [...eventBuffer];
}

async function flushTelemetry(events: FrontendTelemetryEvent[]) {
  try {
    await fetch("/api/telemetry/frontend", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ events })
    });
  } catch {
    // keep local buffer if remote sink is unavailable
  }
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(async () => {
    flushTimer = null;
    if (outboundQueue.length === 0) return;
    const batch = outboundQueue.splice(0, 50);
    await flushTelemetry(batch);
    if (outboundQueue.length > 0) scheduleFlush();
  }, 1500);
}

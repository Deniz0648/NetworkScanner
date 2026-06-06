"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TopologyGraph } from "@/components/topology/topology-graph";
import { TopologyLevel } from "@/domain/graph/adapter";
import { Alarm, AdminReadRawResponseSchema } from "@/domain/contracts/topology";
import { normalizeAdminRaw } from "@/lib/api/topology-client";
import { getTelemetrySnapshot, trackEvent } from "@/lib/observability/telemetry";
import { createScanJob, fetchScanJob } from "@/lib/api/topology-client";
import { useTopologyUIStore } from "@/store/topology-ui-store";

const levels: TopologyLevel[] = ["L0", "L1", "L2"];

export default function TopologyPage() {
  const [metrics, setMetrics] = useState({ renderMs: 0, nodeCount: 0, edgeCount: 0, fpsEstimate: 0, frameDropRatio: 0 });
  const [expandedZoneIds, setExpandedZoneIds] = useState<string[]>([]);
  const [focusMode, setFocusMode] = useState<"none" | "path_trace" | "impact_radius">("none");
  const [fitSelectedTick, setFitSelectedTick] = useState(false);
  const [focusStats, setFocusStats] = useState<{ orphanNodeIds: string[]; downstreamNodeIds: string[] }>({ orphanNodeIds: [], downstreamNodeIds: [] });
  const selectedNodeId = useTopologyUIStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useTopologyUIStore((s) => s.setSelectedNodeId);
  const selectedNodeIds = useTopologyUIStore((s) => s.selectedNodeIds);
  const setSelectedNodeIds = useTopologyUIStore((s) => s.setSelectedNodeIds);
  const searchText = useTopologyUIStore((s) => s.searchText);
  const setSearchText = useTopologyUIStore((s) => s.setSearchText);
  const activeFilters = useTopologyUIStore((s) => s.activeFilters);
  const setActiveFilters = useTopologyUIStore((s) => s.setActiveFilters);
  const savedFilterPresets = useTopologyUIStore((s) => s.savedFilterPresets);
  const saveFilterPreset = useTopologyUIStore((s) => s.saveFilterPreset);
  const nodePositions = useTopologyUIStore((s) => s.nodePositions);
  const setNodePosition = useTopologyUIStore((s) => s.setNodePosition);

  const currentLevel = (activeFilters[0] as TopologyLevel | undefined) ?? "L1";
  const zoneId = currentLevel === "L2" ? "zone-a" : undefined;
  const [data, setData] = useState<ReturnType<typeof normalizeAdminRaw> | null>(null);
  const [alarmList, setAlarmList] = useState<Alarm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [wsState, setWsState] = useState<"baglaniyor" | "bagli" | "yeniden_baglaniyor" | "kapali">("baglaniyor");
  const [lastSuccessAt, setLastSuccessAt] = useState<string | null>(null);
  const [snapshotPick, setSnapshotPick] = useState<"current" | "previous">("current");
  const [scanJobId, setScanJobId] = useState<string>("");
  const [scanStatus, setScanStatus] = useState<string>("bos");
  const lastSnapshotSignatureRef = useRef<string>("");
  const lastSequenceRef = useRef<number>(0);
  const deviceMapRef = useRef<Map<string, Record<string, unknown>>>(new Map());
  const linkMapRef = useRef<Map<string, Record<string, unknown>>>(new Map());

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5016";
    const wsUrl = base.replace("http://", "ws://").replace("https://", "wss://") + "/ws/topology";
    let closed = false;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      setWsState(closed ? "kapali" : "baglaniyor");
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        setWsState("bagli");
        setErrorMessage(null);
      };
      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            sequence?: number;
            admin?: { devices: unknown[]; links: unknown[] };
            alarms?: Array<Record<string, unknown>>;
          };
          if (msg.type === "heartbeat") return;
          if (typeof msg.sequence === "number") {
            const expected = lastSequenceRef.current + 1;
            if (lastSequenceRef.current > 0 && msg.sequence > expected) {
              setErrorMessage(`Mesaj atlandi (beklenen: ${expected}, gelen: ${msg.sequence}). Snapshot bekleniyor.`);
            }
            lastSequenceRef.current = Math.max(lastSequenceRef.current, msg.sequence);
            ws?.send(JSON.stringify({ type: "ack", sequence: lastSequenceRef.current }));
          }
          if (msg.type === "patch") {
            const p = msg as { changes?: { devices?: { added?: unknown[]; updated?: unknown[]; removedIds?: unknown[] }; links?: { added?: unknown[]; updated?: unknown[]; removedIds?: unknown[] } } };
            const d = p.changes?.devices;
            const l = p.changes?.links;
            for (const x of [...(d?.added ?? []), ...(d?.updated ?? [])]) {
              const r = x as Record<string, unknown>;
              const id = String(r.Id ?? r.id ?? "");
              if (id) deviceMapRef.current.set(id, r);
            }
            for (const id of d?.removedIds ?? []) deviceMapRef.current.delete(String(id));
            for (const x of [...(l?.added ?? []), ...(l?.updated ?? [])]) {
              const r = x as Record<string, unknown>;
              const id = String(r.Id ?? r.id ?? "");
              if (id) linkMapRef.current.set(id, r);
            }
            for (const id of l?.removedIds ?? []) linkMapRef.current.delete(String(id));
            const normalizedDevices = [...deviceMapRef.current.values()].map((x) => ({
              id: x.id ?? x.Id, vendor: x.vendor ?? x.Vendor, model: x.model ?? x.Model, type: x.type ?? x.Type,
              ipAddress: x.ipAddress ?? x.IpAddress, macAddress: x.macAddress ?? x.MacAddress, serialNumber: x.serialNumber ?? x.SerialNumber,
              discoveredAt: x.discoveredAt ?? x.DiscoveredAt, siteCode: x.siteCode ?? x.SiteCode, building: x.building ?? x.Building,
              floor: x.floor ?? x.Floor, vrfName: x.vrfName ?? x.VrfName, issues: x.issues ?? x.Issues ?? []
            }));
            const normalizedLinks = [...linkMapRef.current.values()].map((x) => ({
              id: x.id ?? x.Id, sourceDeviceId: x.sourceDeviceId ?? x.SourceDeviceId, targetDeviceId: x.targetDeviceId ?? x.TargetDeviceId, discoveryProtocol: x.discoveryProtocol ?? x.DiscoveryProtocol
            }));
            const adminRaw = AdminReadRawResponseSchema.parse({ devices: normalizedDevices, links: normalizedLinks });
            setData(normalizeAdminRaw(adminRaw, currentLevel));
            setIsLoading(false);
            return;
          }
          if (msg.type !== "snapshot" || !msg.admin) return;
          const normalizedDevices = (msg.admin.devices ?? []).map((d) => {
            const x = d as Record<string, unknown>;
            return {
              id: x.id ?? x.Id,
              vendor: x.vendor ?? x.Vendor,
              model: x.model ?? x.Model,
              type: x.type ?? x.Type,
              ipAddress: x.ipAddress ?? x.IpAddress,
              macAddress: x.macAddress ?? x.MacAddress,
              serialNumber: x.serialNumber ?? x.SerialNumber,
              discoveredAt: x.discoveredAt ?? x.DiscoveredAt,
              siteCode: x.siteCode ?? x.SiteCode,
              building: x.building ?? x.Building,
              floor: x.floor ?? x.Floor,
              vrfName: x.vrfName ?? x.VrfName,
              issues: x.issues ?? x.Issues ?? []
            };
          });
          const normalizedLinks = (msg.admin.links ?? []).map((l) => {
            const x = l as Record<string, unknown>;
            return {
              id: x.id ?? x.Id,
              sourceDeviceId: x.sourceDeviceId ?? x.SourceDeviceId,
              targetDeviceId: x.targetDeviceId ?? x.TargetDeviceId,
              discoveryProtocol: x.discoveryProtocol ?? x.DiscoveryProtocol
            };
          });
          const adminRaw = AdminReadRawResponseSchema.parse({
            devices: normalizedDevices,
            links: normalizedLinks
          });
          deviceMapRef.current = new Map(normalizedDevices.map((x) => [String(x.id), x as unknown as Record<string, unknown>]));
          linkMapRef.current = new Map(normalizedLinks.map((x) => [String(x.id), x as unknown as Record<string, unknown>]));
          const signature = `${adminRaw.devices.length}:${adminRaw.links.length}:${adminRaw.devices[0]?.id ?? ""}:${adminRaw.links[0]?.id ?? ""}`;
          if (signature !== lastSnapshotSignatureRef.current) {
            setData(normalizeAdminRaw(adminRaw, currentLevel));
            lastSnapshotSignatureRef.current = signature;
          }
          const mappedAlarms: Alarm[] = (msg.alarms ?? []).map((raw) => {
            const id = String(raw.id ?? raw.Id ?? "");
            const entityId = String(raw.entityId ?? raw.EntityId ?? "");
            const message = String(raw.message ?? raw.Message ?? "Alarm");
            const severity = String(raw.severity ?? raw.Severity ?? "Info").toLowerCase();
            const status = String(raw.status ?? raw.Status ?? "Open").toLowerCase();
            const openedAt = String(raw.openedAt ?? raw.OpenedAt ?? new Date().toISOString());
            const resolvedAt = String(raw.resolvedAt ?? raw.ResolvedAt ?? openedAt);
            return {
              id,
              nodeId: entityId,
              title: message,
              severity: (severity === "critical" || severity === "warning" ? severity : "info") as "critical" | "warning" | "info",
              status: (status === "resolved" || status === "acknowledged" ? status : "open") as "open" | "acknowledged" | "resolved",
              startedAt: openedAt,
              updatedAt: resolvedAt
            };
          }).filter((a) => a.id && a.nodeId);
          setAlarmList(mappedAlarms);
          setHasError(false);
          setErrorMessage(null);
          setIsLoading(false);
          setLastSuccessAt(new Date().toISOString());
        } catch {
          setHasError(!data);
          setErrorMessage("WebSocket verisi islenemedi. Mesaj formati beklenen semaya uymuyor.");
          setIsLoading(false);
        }
      };
      ws.onclose = () => {
        if (!closed) {
          setWsState("yeniden_baglaniyor");
          setErrorMessage("WebSocket baglantisi koptu. Yeniden baglaniliyor...");
          retryTimer = setTimeout(connect, 1500);
        } else {
          setWsState("kapali");
        }
      };
      ws.onerror = () => {
        setErrorMessage("WebSocket baglantisinda hata olustu.");
        ws?.close();
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      ws?.close();
    };
  }, [currentLevel]);

  const selectedNode = useMemo(() => {
    if (!data || !selectedNodeId) return null;
    return data.nodes.find((node) => node.id === selectedNodeId) ?? null;
  }, [data, selectedNodeId]);

  const filteredData = useMemo(() => {
    if (!data) return data;
    const tokens = new Set(activeFilters.filter((f) => f.includes(":")));
    const validTypes = new Set(["router", "switch", "backbone", "firewall", "ap", "loadbalancer", "camera", "server"]);
    const nodes = data.nodes.filter((n) => {
      const text = [n.label, n.id, String(n.meta.ip ?? ""), String(n.meta.mac ?? ""), String(n.meta.serial ?? "")].join(" ").toLowerCase();
      const queryOk = !searchText.trim() || text.includes(searchText.trim().toLowerCase());
      const typeOk = [...tokens].filter((t) => t.startsWith("type:")).filter((t) => validTypes.has(t.replace("type:", ""))).every((t) => n.type === t.replace("type:", ""));
      const vendorOk = [...tokens].filter((t) => t.startsWith("vendor:")).every((t) => String(n.meta.vendor ?? "") === t.replace("vendor:", ""));
      const siteOk = [...tokens].filter((t) => t.startsWith("site:")).every((t) => n.siteId === t.replace("site:", ""));
      const vrfOk = [...tokens].filter((t) => t.startsWith("vrf:")).every((t) => String(n.meta.vrf ?? "") === t.replace("vrf:", ""));
      const healthOk = [...tokens].filter((t) => t.startsWith("health:")).every((t) => n.health === t.replace("health:", ""));
      const sevTokens = [...tokens].filter((t) => t.startsWith("severity:")).map((t) => t.replace("severity:", ""));
      const sevOk = sevTokens.length === 0 || sevTokens.some((s) => (n.alarmSummary as Record<string, number>)[s] > 0);
      return queryOk && typeOk && vendorOk && siteOk && vrfOk && healthOk && sevOk;
    });
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = data.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));
    return { ...data, nodes, edges };
  }, [data, activeFilters, searchText]);
  const locationGroups = useMemo(() => {
    const groups = new Map<string, { total: number; selected: number }>();
    const selectedSet = new Set(selectedNodeIds);
    for (const n of filteredData?.nodes ?? []) {
      const site = String(n.siteId ?? "SITE");
      const building = String(n.meta.building ?? "Bina");
      const floor = String(n.meta.floor ?? "Kat");
      const key = `${site} > ${building} > ${floor}`;
      const prev = groups.get(key) ?? { total: 0, selected: 0 };
      prev.total += 1;
      if (selectedSet.has(n.id)) prev.selected += 1;
      groups.set(key, prev);
    }
    return [...groups.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.total - a.total);
  }, [filteredData?.nodes, selectedNodeIds]);

  if (isLoading) return <main><section className="card">Topoloji yukleniyor...</section></main>;
  if (hasError || !data) return <main><section className="card">Topoloji verisi yuklenemedi. API baglantisini kontrol et. {errorMessage ? `Detay: ${errorMessage}` : ""}</section></main>;
  const activeAlarmList = alarmList.filter((a) => a.status !== "resolved");
  const selectedNodeAlarms = selectedNode ? alarmList.filter((a) => a.nodeId === selectedNode.id) : [];
  const faultProfile = {
    snmpTimeout: alarmList.some((a) => a.title.toLowerCase().includes("snmp timeout")),
    sshFail: alarmList.some((a) => a.title.toLowerCase().includes("ssh fail")),
    lldpDisabled: alarmList.some((a) => a.title.toLowerCase().includes("lldp disabled")),
    partialData: false
  };

  return (
    <main>
      <header className="hero">
        <div>
          <h1 style={{ margin: 0 }}>Topoloji Operasyon Merkezi</h1>
          <p style={{ margin: "6px 0 0", color: "var(--text-muted)" }}>Canli ag haritasi, alarmlar ve odak modlari.</p>
        </div>
        <Link href="/">Genel Bakis</Link>
      </header>

      <section className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
        Yol: Site {">"} {zoneId ?? "Tum Bolgeler"} {">"} {selectedNode?.label ?? "Secim yok"}
      </section>
      <section className="card" style={{ color: "var(--text-muted)", fontSize: 13 }}>
        WS Durumu: {wsState} {lastSuccessAt ? `| Son basarili veri: ${new Date(lastSuccessAt).toLocaleTimeString("tr-TR")}` : ""} {errorMessage ? `| Uyari: ${errorMessage}` : ""}
      </section>

      <section className="card toolbar">
        {levels.map((level) => <button key={level} onClick={() => setActiveFilters([level])}>{level}</button>)}
        <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Hostname, IP, MAC veya seri ara" style={{ minWidth: 280 }} />
        <button onClick={() => saveFilterPreset("NOC Vardiya A", activeFilters)}>Filtre Kaydet</button>
        <select onChange={(e) => e.target.value && setActiveFilters(savedFilterPresets[e.target.value] ?? [])}><option value="">Kayitli Filtre Yukle</option>{Object.keys(savedFilterPresets).map((name) => <option key={name} value={name}>{name}</option>)}</select>
        <button onClick={() => setExpandedZoneIds((prev) => (prev.includes("zone-a") ? prev : [...prev, "zone-a"]))}>Bolgeyi Genislet</button>
        <button onClick={() => setExpandedZoneIds([])}>Tumunu Daralt</button>
        <button onClick={() => setFitSelectedTick((v) => !v)}>Secili Alt Grafa Sigdir</button>
        <select value={focusMode} onChange={(e) => setFocusMode(e.target.value as "none" | "path_trace" | "impact_radius")}>
          <option value="none">Odak: Kapali</option>
          <option value="path_trace">Odak: Yol Izleme</option>
          <option value="impact_radius">Odak: Etki Alani</option>
        </select>
        <button onClick={async () => { setScanStatus("olusturuluyor"); try { const job = await createScanJob(); setScanJobId(job.id); setScanStatus(job.status); } catch { setScanStatus("basarisiz"); } }}>Tarama Baslat</button>
        <button onClick={async () => { if (!scanJobId) return; try { const job = await fetchScanJob(scanJobId); setScanStatus(job.status); } catch { setScanStatus("basarisiz"); } }}>Durum Yenile</button>
      </section>

      <TopologyGraph
        nodes={filteredData?.nodes ?? []}
        edges={filteredData?.edges ?? []}
        level={currentLevel}
        searchText={searchText}
        onSelectNode={setSelectedNodeId}
        onSelectNodes={setSelectedNodeIds}
        onMetrics={(m) => {
          const frameDropRatio = Math.max(0, Number(((16.7 / Math.max(16.7, m.renderMs)) * 100).toFixed(1)));
          const next = { ...m, frameDropRatio };
          setMetrics(next);
          trackEvent({ type: "render_metrics", ...next, timestamp: new Date().toISOString() });
        }}
        persistedNodePositions={nodePositions}
        onPersistNodePosition={setNodePosition}
        focusMode={focusMode}
        focusAnchorNodeId={selectedNodeId}
        onFocusStats={setFocusStats}
        fitSelected={fitSelectedTick}
        alarms={alarmList}
        diffHighlight={snapshotPick === "current" ? { addedNodeIds: [], updatedNodeIds: [], removedNodeIds: [] } : undefined}
      />

      <section className="grid-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Performans</h2>
          <p style={{ color: "var(--text-muted)" }}>Render: {metrics.renderMs.toFixed(1)}ms | Dugum: {metrics.nodeCount} | Baglanti: {metrics.edgeCount} | FPS: {metrics.fpsEstimate}</p>
          <p style={{ color: "var(--text-muted)" }}>Tarama Isi: {scanJobId || "-"} | Durum: {scanStatus}</p>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Secili Dugum</h2>
          <p style={{ color: "var(--text-muted)" }}>Toplu secim: {selectedNodeIds.length}</p>
          {selectedNode ? <pre style={{ margin: 0, color: "var(--text-muted)", whiteSpace: "pre-wrap" }}>{JSON.stringify(selectedNode, null, 2)}</pre> : <p style={{ margin: 0, color: "var(--text-muted)" }}>Henuz dugum secilmedi.</p>}
        </section>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Lokasyon Gruplama</h2>
        <div style={{ display: "grid", gap: 6 }}>
          {locationGroups.map((g) => (
            <div key={g.key} style={{ display: "flex", justifyContent: "space-between", border: "1px solid var(--surface-2)", borderRadius: 8, padding: "8px 10px" }}>
              <span>{g.key}</span>
              <span style={{ color: "var(--text-muted)" }}>{g.selected}/{g.total}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Alarm Paneli</h2>
        <p style={{ margin: "4px 0", color: "var(--text-muted)" }}>Aktif alarm sayisi: {activeAlarmList.length}</p>
        <div style={{ display: "grid", gap: 6 }}>
          {activeAlarmList.map((alarm) => <button key={alarm.id} onClick={() => setSelectedNodeId(alarm.nodeId)} style={{ textAlign: "left" }}>{alarm.severity.toUpperCase()} | {alarm.status.toUpperCase()} | {alarm.title}</button>)}
          {activeAlarmList.length === 0 ? <p style={{ margin: 0, color: "var(--text-muted)" }}>Aktif alarm yok.</p> : null}
        </div>
      </section>

      <section className="grid-2">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Ariza Profili</h2>
          <p>SNMP timeout: {faultProfile.snmpTimeout ? "evet" : "hayir"}</p>
          <p>SSH fail: {faultProfile.sshFail ? "evet" : "hayir"}</p>
          <p>LLDP disabled: {faultProfile.lldpDisabled ? "evet" : "hayir"}</p>
          <p>Kismi veri: {faultProfile.partialData ? "evet" : "hayir"}</p>
          <p>Secili dugum alarmlari: {selectedNodeAlarms.map((a) => `${a.severity}/${a.status}`).join(", ") || "-"}</p>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Anlik Goruntu Farki</h2>
          <label style={{ color: "var(--text-muted)" }}>Karsilastirma secimi</label>
          <select value={snapshotPick} onChange={(e) => setSnapshotPick(e.target.value as "current" | "previous")}>
            <option value="current">Guncel</option>
            <option value="previous">Onceki</option>
          </select>
          <p style={{ margin: "8px 0 0", color: "var(--text-muted)" }}>Anlik goruntuler: websocket akisi uzerinden guncelleniyor</p>
        </section>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Odak Listeleri</h2>
        <p style={{ color: "var(--text-muted)", margin: "4px 0" }}>Yetim dugumler: {focusStats.orphanNodeIds.join(", ") || "-"}</p>
        <p style={{ color: "var(--text-muted)", margin: "4px 0" }}>Asagi akis dugumleri: {focusStats.downstreamNodeIds.join(", ") || "-"}</p>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Gozlemlenebilirlik</h2>
        <p style={{ color: "var(--text-muted)", margin: "4px 0" }}>Son olay sayisi: {getTelemetrySnapshot().length}</p>
      </section>
    </main>
  );
}

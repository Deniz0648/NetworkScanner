"use client";

import Link from "next/link";
import { useAlarms, useTopologyRead } from "@/lib/api/topology-hooks";

export default function HomePage() {
  const { data } = useTopologyRead("L1");
  const { data: alarms } = useAlarms();
  const openAlarms = (alarms?.alarms ?? []).filter((a) => a.status !== "resolved").length;

  return (
    <main>
      <section className="hero">
        <div>
          <h1 style={{ margin: 0 }}>Fabrika Ag Gosterge Paneli</h1>
          <p style={{ margin: "6px 0 0", color: "var(--text-muted)" }}>Topoloji, alarm ve operasyon durumunun canli ozeti.</p>
        </div>
        <div className="toolbar">
          <Link href="/topology">Topolojiyi Ac</Link>
          <Link href="/scans">Tarama Baslat</Link>
        </div>
      </section>
      <section className="grid-2">
        <article className="card"><h3>Dugum</h3><p>{data?.nodes.length ?? 0}</p></article>
        <article className="card"><h3>Baglanti</h3><p>{data?.edges.length ?? 0}</p></article>
        <article className="card"><h3>Acik Alarm</h3><p>{openAlarms}</p></article>
        <article className="card"><h3>Saglikli Cihaz</h3><p>{(data?.nodes ?? []).filter((n) => n.health === "healthy").length}</p></article>
      </section>
    </main>
  );
}

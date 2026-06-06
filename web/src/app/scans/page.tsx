"use client";

import { useState } from "react";
import { createScanJob, fetchScanJob } from "@/lib/api/topology-client";

export default function ScansPage() {
  const [jobId, setJobId] = useState("");
  const [status, setStatus] = useState("idle");

  return (
    <main>
      <section className="hero"><h1 style={{ margin: 0 }}>Taramalar</h1></section>
      <section className="card toolbar">
        <button onClick={async () => { const j = await createScanJob(); setJobId(j.id); setStatus(j.status); }}>Tarama Başlat</button>
        <button onClick={async () => { if (!jobId) return; const j = await fetchScanJob(jobId); setStatus(j.status); }}>Durum Yenile</button>
        <span>Is: {jobId || "-"}</span>
        <span>Durum: {status}</span>
      </section>
    </main>
  );
}

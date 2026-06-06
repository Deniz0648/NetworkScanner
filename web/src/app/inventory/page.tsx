"use client";

import { useTopologyRead } from "@/lib/api/topology-hooks";

export default function InventoryPage() {
  const { data } = useTopologyRead("L2");
  return (
    <main>
      <section className="hero"><h1 style={{ margin: 0 }}>Envanter</h1></section>
      <section className="card">
        {(data?.nodes ?? []).map((n) => <div key={n.id}>{n.label} | {n.type} | {String(n.meta.ip ?? "-")}</div>)}
      </section>
    </main>
  );
}

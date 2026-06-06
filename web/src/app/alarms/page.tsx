"use client";

import { useAlarms } from "@/lib/api/topology-hooks";

export default function AlarmsPage() {
  const { data } = useAlarms();
  const alarms = data?.alarms ?? [];
  return (
    <main>
      <section className="hero"><h1 style={{ margin: 0 }}>Alarmlar</h1></section>
      <section className="card">
        {alarms.length === 0 ? "Alarm yok" : alarms.map((a) => <div key={a.id}>{a.severity.toUpperCase()} | {a.status} | {a.title}</div>)}
      </section>
    </main>
  );
}

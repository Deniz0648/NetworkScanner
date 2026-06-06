import Link from "next/link";
import "./globals.css";
import { AppProviders } from "@/providers/app-providers";
import { AppErrorBoundary } from "@/components/app-error-boundary";

const nav = [
  { href: "/", label: "Genel Bakis" },
  { href: "/topology", label: "Topoloji" },
  { href: "/alarms", label: "Alarmlar" },
  { href: "/inventory", label: "Envanter" },
  { href: "/scans", label: "Taramalar" }
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppErrorBoundary>
          <AppProviders>
            <div className="app-shell">
              <aside className="sidebar">
                <div className="brand">
                  <h3>NetworkScanner</h3>
                  <p>Fabrika NOC Konsolu</p>
                </div>
                <nav className="nav-list">
                  {nav.map((item) => (
                    <Link key={item.href} className="nav-link" href={item.href}>
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </aside>
              <section className="main">
                <header className="topbar">
                  <strong>Operasyon Merkezi</strong>
                  <span>Gercek zamanli topoloji ve alarm izleme</span>
                </header>
                <div className="content">{children}</div>
              </section>
            </div>
          </AppProviders>
        </AppErrorBoundary>
      </body>
    </html>
  );
}

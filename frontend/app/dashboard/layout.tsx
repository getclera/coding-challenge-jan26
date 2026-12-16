import Link from "next/link";
import { Tabs } from "./tabs";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6">
          <Link href="/dashboard" aria-label="Matchmaking Dashboard" className="flex items-center gap-2 whitespace-nowrap font-semibold tracking-tight">
            <span aria-hidden>🍎</span>
            <span className="hidden md:inline">Matchmaking Dashboard</span>
            <span aria-hidden>🍊</span>
          </Link>
          <Tabs />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

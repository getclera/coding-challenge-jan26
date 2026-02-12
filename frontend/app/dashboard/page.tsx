import { Suspense } from "react";
import { getDashboardData } from "./loader";
import { ConversationSection } from "../components/ConversationSection";
import { DashboardContent } from "../components/DashboardContent";

export interface MatchMetrics {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  successRate: number;
}

async function DashboardDataWrapper() {
  const data = await getDashboardData();
  return <DashboardContent initialData={data} />;
}

function MetricCardSkeleton() {
  return (
    <div className="metric-card animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-8 rounded bg-[var(--color-border)]" />
        <div className="h-4 w-20 rounded bg-[var(--color-border)]" />
      </div>
      <div className="mt-4">
        <div className="h-8 w-24 rounded bg-[var(--color-border)]" />
        <div className="mt-2 h-4 w-32 rounded bg-[var(--color-border)]" />
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <MetricCardSkeleton key={i} />
      ))}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen">
      {/* Header — bold colored band, no glassmorphism */}
      <header className="relative overflow-hidden border-b-2 border-[var(--color-border)]"
        style={{
          background: "linear-gradient(135deg, var(--color-card) 0%, var(--color-background) 100%)",
        }}
      >
        {/* Decorative fruit silhouettes */}
        <div className="absolute -right-8 -top-8 text-[120px] opacity-[0.04] select-none pointer-events-none leading-none" aria-hidden>
          🍎
        </div>
        <div className="absolute right-24 -bottom-4 text-[80px] opacity-[0.04] select-none pointer-events-none leading-none" aria-hidden>
          🍊
        </div>

        <div className="mx-auto max-w-7xl px-6 py-7">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-3xl">🍎</span>
                  <span className="text-xl text-[var(--color-muted)]">&times;</span>
                  <span className="text-3xl">🍊</span>
                </div>
                <div className="h-8 w-[3px] bg-[var(--color-primary)] rounded-full" />
                <h1 className="text-2xl font-extrabold tracking-tight">
                  The Orchard
                </h1>
              </div>
              <p className="text-sm text-[var(--color-muted)] ml-[1px] tracking-wide">
                Matchmaking Dashboard &mdash; creating perfect pears, one match at a time
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <section className="mb-10">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1.5 h-6 rounded-full bg-[var(--color-primary)]" />
            <h2 className="text-lg font-bold tracking-tight">Overview Metrics</h2>
          </div>
          <Suspense fallback={<DashboardSkeleton />}>
            <DashboardDataWrapper />
          </Suspense>
        </section>

        <section className="mb-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-1.5 h-6 rounded-full bg-[var(--color-pear)]" />
            <h2 className="text-lg font-bold tracking-tight">
              Live Matchmaking Conversations
            </h2>
          </div>
          <div className="card border-l-[var(--color-pear)] min-h-[400px] p-6">
            <ConversationSection />
          </div>
        </section>
      </main>
    </div>
  );
}

import { Suspense } from "react";
import { getDashboardData, type DashboardMetrics, type TopPair } from "./loader";
import { ConversationPanel } from "./ConversationPanel";

// =============================================================================
// SERVER DATA
// =============================================================================

async function DashboardContent() {
  const data = await getDashboardData();

  return (
    <>
      <MetricsRow data={data} />

      <section className="mb-8">
        <h2 className="mb-4 text-lg font-semibold">Recent Matches</h2>
        <RecentMatchesFeed pairs={data.topPairs} />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-lg font-semibold">Analytics</h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ScoreDistributionChart distribution={data.scoreDistribution} total={data.totalMatches} />
          <BilateralBalanceChart
            avgA2O={data.avgAppleToOrange}
            avgO2A={data.avgOrangeToApple}
          />
        </div>
      </section>
    </>
  );
}

// =============================================================================
// METRICS ROW
// =============================================================================

function MetricsRow({ data }: { data: DashboardMetrics }) {
  const qualityPct = Math.round(data.avgMutualScore * 100);

  return (
    <section className="mb-8">
      <h2 className="mb-4 text-lg font-semibold">System Performance</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Match Quality"
          value={`${qualityPct}%`}
          sub="Avg mutual compatibility"
          accent={qualityPct >= 70 ? "pear" : qualityPct >= 50 ? "orange" : "apple"}
        />
        <MetricCard
          label="Coverage"
          value={`${data.matchCoverage}%`}
          sub="Fruits with at least 1 match"
          accent="pear"
        />
        <MetricCard
          label="Bilateral Balance"
          value={balanceLabel(data.avgAppleToOrange, data.avgOrangeToApple)}
          sub={`A→O ${Math.round(data.avgAppleToOrange * 100)}% / O→A ${Math.round(data.avgOrangeToApple * 100)}%`}
          accent="primary"
        />
        <MetricCard
          label="Total Matches"
          value={data.totalMatches}
          sub={`${data.totalApples} apples · ${data.totalOranges} oranges`}
          accent="primary"
        />
      </div>
    </section>
  );
}

function balanceLabel(a2o: number, o2a: number): string {
  if (a2o === 0 && o2a === 0) return "N/A";
  const ratio = Math.min(a2o, o2a) / Math.max(a2o, o2a);
  if (ratio >= 0.9) return "Balanced";
  if (ratio >= 0.7) return "Slight skew";
  return "Imbalanced";
}

interface MetricCardProps {
  label: string;
  value: string | number;
  sub: string;
  accent: "apple" | "orange" | "pear" | "primary";
}

const accentColor: Record<string, string> = {
  apple: "border-l-red-500",
  orange: "border-l-orange-500",
  pear: "border-l-lime-500",
  primary: "border-l-blue-500",
};

function MetricCard({ label, value, sub, accent }: MetricCardProps) {
  return (
    <div
      className={`metric-card border-l-4 ${accentColor[accent]}`}
    >
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-2 font-mono text-3xl font-bold tabular-nums tracking-tight overflow-visible">{value}</p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </div>
  );
}

// =============================================================================
// RECENT MATCHES FEED
// =============================================================================

function RecentMatchesFeed({ pairs }: { pairs: TopPair[] }) {
  if (pairs.length === 0) {
    return (
      <div className="card flex items-center justify-center py-12 text-muted">
        <div className="text-center">
          <p className="text-3xl mb-2">🍐</p>
          <p className="text-sm">
            No matches yet. Start a conversation to create your first pear!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pairs.slice(0, 6).map((pair) => {
        const pct = Math.round(pair.mutualScore * 100);
        return (
          <div
            key={pair.id}
            className="card hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🍎</span>
                <span className="text-[10px] font-mono text-muted truncate max-w-[60px]">
                  {pair.appleId.split(":")[1]?.slice(0, 8) ?? pair.appleId.slice(0, 8)}
                </span>
                <span className="text-muted">↔</span>
                <span className="text-lg">🍊</span>
                <span className="text-[10px] font-mono text-muted truncate max-w-[60px]">
                  {pair.orangeId.split(":")[1]?.slice(0, 8) ?? pair.orangeId.slice(0, 8)}
                </span>
              </div>
              <span
                className={`text-sm font-bold ${pct >= 85 ? "text-emerald-600 dark:text-emerald-400" : pct >= 70 ? "text-lime-600 dark:text-lime-400" : "text-amber-600 dark:text-amber-400"}`}
              >
                {pct}%
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden mb-2">
              <div
                className={`h-full rounded-full ${pct >= 85 ? "bg-emerald-500" : pct >= 70 ? "bg-lime-500" : pct >= 50 ? "bg-amber-500" : "bg-red-500"}`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] text-muted">
              <span>A→O {Math.round(pair.appleToOrangeScore * 100)}%</span>
              <span>O→A {Math.round(pair.orangeToAppleScore * 100)}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =============================================================================
// ANALYTICS CHARTS
// =============================================================================

function ScoreDistributionChart({
  distribution,
  total,
}: {
  distribution: { low: number; medium: number; high: number; excellent: number };
  total: number;
}) {
  const buckets = [
    { label: "< 50%", value: distribution.low, color: "bg-red-400" },
    { label: "50–69%", value: distribution.medium, color: "bg-amber-400" },
    { label: "70–84%", value: distribution.high, color: "bg-lime-400" },
    { label: "85%+", value: distribution.excellent, color: "bg-emerald-400" },
  ];

  const maxVal = Math.max(...buckets.map((b) => b.value), 1);

  return (
    <div className="card">
      <h3 className="mb-1 font-medium">Score Distribution</h3>
      <p className="mb-4 text-xs text-muted">
        How match quality is distributed across all {total} matches
      </p>

      {total === 0 ? (
        <div className="flex items-center justify-center py-8 text-sm text-muted">
          No data yet
        </div>
      ) : (
        <div className="space-y-3">
          {buckets.map((b) => {
            const pct = total > 0 ? Math.round((b.value / total) * 100) : 0;
            return (
              <div key={b.label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium">{b.label}</span>
                  <span className="text-xs text-muted">
                    {b.value} ({pct}%)
                  </span>
                </div>
                <div className="h-5 rounded bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded ${b.color} transition-all duration-500`}
                    style={{
                      width: `${(b.value / maxVal) * 100}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BilateralBalanceChart({
  avgA2O,
  avgO2A,
}: {
  avgA2O: number;
  avgO2A: number;
}) {
  const a2oPct = Math.round(avgA2O * 100);
  const o2aPct = Math.round(avgO2A * 100);
  const hasData = avgA2O > 0 || avgO2A > 0;

  return (
    <div className="card">
      <h3 className="mb-1 font-medium">Bilateral Fairness</h3>
      <p className="mb-4 text-xs text-muted">
        Are matches equally good for both sides?
      </p>

      {!hasData ? (
        <div className="flex items-center justify-center py-8 text-sm text-muted">
          No data yet
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium flex items-center gap-1.5">
                🍎 Apple → Orange
              </span>
              <span className="text-sm font-bold">{a2oPct}%</span>
            </div>
            <div className="h-6 rounded bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded bg-red-400 transition-all duration-500"
                style={{ width: `${a2oPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium flex items-center gap-1.5">
                🍊 Orange → Apple
              </span>
              <span className="text-sm font-bold">{o2aPct}%</span>
            </div>
            <div className="h-6 rounded bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded bg-orange-400 transition-all duration-500"
                style={{ width: `${o2aPct}%` }}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-700 text-center">
            <p className="text-sm">
              {(() => {
                const diff = Math.abs(a2oPct - o2aPct);
                if (diff <= 5)
                  return (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Well balanced — both sides are equally satisfied
                    </span>
                  );
                if (diff <= 15)
                  return (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      Slight skew — {a2oPct > o2aPct ? "apples" : "oranges"}{" "}
                      are slightly more satisfied
                    </span>
                  );
                return (
                  <span className="text-red-600 dark:text-red-400 font-medium">
                    Imbalanced — {a2oPct > o2aPct ? "apples" : "oranges"} benefit
                    more from current matches
                  </span>
                );
              })()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// SKELETONS
// =============================================================================

function MetricCardSkeleton() {
  return (
    <div className="metric-card border-l-4 border-l-zinc-300 dark:border-l-zinc-600 animate-pulse">
      <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-zinc-700" />
      <div className="mt-3 h-8 w-20 rounded bg-zinc-200 dark:bg-zinc-700" />
      <div className="mt-2 h-3 w-32 rounded bg-zinc-200 dark:bg-zinc-700" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <section className="mb-8">
        <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-zinc-700 mb-4" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <MetricCardSkeleton key={i} />
          ))}
        </div>
      </section>
      <section className="mb-8">
        <div className="h-5 w-32 rounded bg-zinc-200 dark:bg-zinc-700 mb-4" />
        <div className="card h-32 animate-pulse" />
      </section>
      <section className="mb-8">
        <div className="h-5 w-24 rounded bg-zinc-200 dark:bg-zinc-700 mb-4" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card h-64 animate-pulse" />
          <div className="card h-64 animate-pulse" />
        </div>
      </section>
    </>
  );
}

// =============================================================================
// PAGE
// =============================================================================

export default function DashboardPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80 sticky top-0 z-10">
        <div className="mx-auto max-w-7xl px-6 py-5">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                🍎 Matchmaking Dashboard 🍊
              </h1>
              <p className="mt-0.5 text-sm text-muted">
                Creating perfect pears, one match at a time
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">
            Matchmaking Conversation
          </h2>
          <ConversationPanel />
        </section>

        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardContent />
        </Suspense>
      </main>
    </div>
  );
}

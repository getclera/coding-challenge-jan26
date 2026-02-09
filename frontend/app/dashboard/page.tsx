import { Suspense } from "react";
import { getDashboardData } from "./loader";
import { ConversationPanel } from "./ConversationPanel";
import { ControlPanel } from "./ControlPanel";
import { MatchQualityChart } from "./charts/MatchQualityChart";
import { UnmatchedChart } from "./charts/UnmatchedChart";
import { PreferencePopularityChart } from "./charts/PreferencePopularityChart";
import { ScoreBalanceChart } from "./charts/ScoreBalanceChart";
import { ConfidenceChart } from "./charts/ConfidenceChart";
import { SupplyDemandChart } from "./charts/SupplyDemandChart";
import { SCORE_THRESHOLDS } from "@/lib/constants";

// =============================================================================
// ⚠️  DISCLAIMER
// =============================================================================
// This dashboard is SCAFFOLDING ONLY. Feel free to:
// - Completely redesign the layout and components
// - Remove any sections that don't fit your vision
// - Add entirely new metrics and visualizations
// - Change the styling, colors, and theme
//
// BE CREATIVE! This is just a starting point to get you going.
// =============================================================================

// =============================================================================
// TYPES
// =============================================================================

// These are example types - define your own based on your solution!
export interface MatchMetrics {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  successRate: number;
}

// =============================================================================
// SERVER DATA LOADING
// =============================================================================

async function DashboardContent() {
  const data = await getDashboardData();

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
      {/* 
        ⚠️ EXAMPLE METRICS - Replace with your own!
        Think about what metrics actually demonstrate your system is working well.
        These are just placeholders to show the pattern.
      */}
      <MetricCard
        title="Total Apples"
        value={data.metrics.totalApples}
        icon="🍎"
        description="Apples in the system"
      />
      <MetricCard
        title="Total Oranges"
        value={data.metrics.totalOranges}
        icon="🍊"
        description="Oranges in the system"
      />
      <MetricCard
        title="Total Matches"
        value={data.metrics.totalMatches}
        icon="🍐"
        description="Successful pear-ings"
      />
      <MetricCard
        title="Success Rate"
        value={`${data.metrics.successRate}%`}
        icon="📊"
        description="Match success rate"
      />
    </div>
  );
}

async function RecentMatchesContent() {
  const data = await getDashboardData();
  const matches = data.recentMatches;

  if (matches.length === 0) {
    return (
      <tr>
        <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
          No matches yet. Start a new conversation to create your first pear! 🍐
        </td>
      </tr>
    );
  }

  return (
    <>
      {matches.map((match) => (
        <tr
          key={match.id}
          className="border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
        >
          <td className="px-4 py-3">
            <div className="flex items-center gap-2">
              <span>🍎</span>
              <span className="text-xs font-mono text-muted">
                {match.in.replace("apple:", "")}
              </span>
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex items-center gap-2">
              <span>🍊</span>
              <span className="text-xs font-mono text-muted">
                {match.out.replace("orange:", "")}
              </span>
            </div>
          </td>
          <td className="px-4 py-3">
            <div className="flex items-center gap-2">
              <span
                className={`font-semibold ${
                  match.mutual_score >= SCORE_THRESHOLDS.HIGH
                    ? "text-green-600 dark:text-green-400"
                    : match.mutual_score >= SCORE_THRESHOLDS.MEDIUM
                      ? "text-yellow-600 dark:text-yellow-400"
                      : "text-red-600 dark:text-red-400"
                }`}
              >
                {match.mutual_score}%
              </span>
              <div className="h-2 w-16 rounded-full bg-zinc-200 dark:bg-zinc-700">
                <div
                  className={`h-full rounded-full ${
                    match.mutual_score >= SCORE_THRESHOLDS.HIGH
                      ? "bg-green-500"
                      : match.mutual_score >= SCORE_THRESHOLDS.MEDIUM
                        ? "bg-yellow-500"
                        : "bg-red-500"
                  }`}
                  style={{ width: `${match.mutual_score}%` }}
                />
              </div>
            </div>
          </td>
          <td className="px-4 py-3">
            <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
              Matched
            </span>
          </td>
          <td className="px-4 py-3 text-sm text-muted">
            {new Date(match.created_at).toLocaleString()}
          </td>
        </tr>
      ))}
    </>
  );
}

async function MatchQualityContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Match Quality Distribution</h3>
      <MatchQualityChart matchScores={data.matchScores} />
    </div>
  );
}

async function UnmatchedContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Unmatched Fruits</h3>
      <UnmatchedChart
        unmatched={data.unmatched}
        totalApples={data.metrics.totalApples}
        totalOranges={data.metrics.totalOranges}
      />
    </div>
  );
}

async function PreferencePopularityContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Preference Popularity</h3>
      <PreferencePopularityChart preferences={data.preferences} />
    </div>
  );
}

async function ScoreBalanceContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Score Balance</h3>
      <ScoreBalanceChart matchScores={data.matchScores} />
    </div>
  );
}

async function ConfidenceContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Confidence Distribution</h3>
      <ConfidenceChart matchScores={data.matchScores} />
    </div>
  );
}

async function SupplyDemandContent() {
  const data = await getDashboardData();
  return (
    <div className="card min-h-[300px]">
      <h3 className="mb-4 font-medium">Supply vs Demand</h3>
      <SupplyDemandChart
        preferences={data.preferences}
        attributes={data.attributes}
      />
    </div>
  );
}

function ChartSkeleton({ title }: { title: string }) {
  return (
    <div className="card min-h-[300px] animate-pulse">
      <h3 className="mb-4 font-medium">{title}</h3>
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="w-16 h-4 rounded bg-zinc-200 dark:bg-zinc-700" />
            <div className="flex-1 h-6 rounded bg-zinc-200 dark:bg-zinc-700" />
            <div className="w-8 h-4 rounded bg-zinc-200 dark:bg-zinc-700" />
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentMatchesSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, i) => (
        <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800">
          <td className="px-4 py-3">
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </td>
          <td className="px-4 py-3">
            <div className="h-4 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </td>
          <td className="px-4 py-3">
            <div className="h-4 w-20 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </td>
          <td className="px-4 py-3">
            <div className="h-4 w-16 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </td>
          <td className="px-4 py-3">
            <div className="h-4 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
          </td>
        </tr>
      ))}
    </>
  );
}

// =============================================================================
// COMPONENTS
// =============================================================================

// ⚠️ These components are examples - build your own or modify as needed!

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: string;
  description: string;
}

function MetricCard({ title, value, icon, description }: MetricCardProps) {
  return (
    <div className="metric-card">
      <div className="flex items-center justify-between">
        <span className="text-2xl">{icon}</span>
        <span className="text-xs uppercase tracking-wide text-muted">
          {title}
        </span>
      </div>
      <div className="mt-4">
        <p className="text-3xl font-bold">{value}</p>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}

function MetricCardSkeleton() {
  return (
    <div className="metric-card animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-8 rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="h-4 w-20 rounded bg-zinc-200 dark:bg-zinc-700" />
      </div>
      <div className="mt-4">
        <div className="h-8 w-24 rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="mt-2 h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-700" />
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

// =============================================================================
// PAGE
// =============================================================================

export default function DashboardPage() {
  return (
    <div className="min-h-screen">
      {/* Header - Feel free to redesign! */}
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                🍎 Matchmaking Dashboard 🍊
              </h1>
              <p className="mt-1 text-sm text-muted">
                Creating perfect pears, one match at a time
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">

        {/* Conversation Section */}
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">
            Fruit Conversation
          </h2>
          <ConversationPanel />
        </section>

        {/* Metrics Section */}
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">Overview Metrics</h2>
          <Suspense fallback={<DashboardSkeleton />}>
            <DashboardContent />
          </Suspense>
        </section>

        

        {/* Recent Matches Section */}
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">Recent Matches</h2>
          <div className="card">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-700">
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                      Apple
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                      Orange
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                      Match Score
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-muted">
                      Created At
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <Suspense fallback={<RecentMatchesSkeleton />}>
                    <RecentMatchesContent />
                  </Suspense>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Analytics Section */}
        <section>
          <h2 className="mb-4 text-lg font-semibold">Analytics</h2>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Suspense fallback={<ChartSkeleton title="Match Quality Distribution" />}>
              <MatchQualityContent />
            </Suspense>
            <Suspense fallback={<ChartSkeleton title="Score Balance" />}>
              <ScoreBalanceContent />
            </Suspense>
            <Suspense fallback={<ChartSkeleton title="Preference Popularity" />}>
              <PreferencePopularityContent />
            </Suspense>
            <Suspense fallback={<ChartSkeleton title="Supply vs Demand" />}>
              <SupplyDemandContent />
            </Suspense>
            <Suspense fallback={<ChartSkeleton title="Confidence Distribution" />}>
              <ConfidenceContent />
            </Suspense>
            <Suspense fallback={<ChartSkeleton title="Unmatched Fruits" />}>
              <UnmatchedContent />
            </Suspense>
          </div>
        </section>

        {/* Control Panel Section */}
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">Controls</h2>
          <ControlPanel />
        </section>

      </main>
    </div>
  );
}

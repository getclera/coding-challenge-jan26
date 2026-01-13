"use client";

import {useEffect, useMemo, useState} from "react";
import {type GlobalMetrics, type SessionResult, useMatchmakingStore} from "@/lib/store";
import {
  formatBoolean,
  formatScore,
  formatShineFactor,
  type FruitAttributes,
  getScoreColor,
  type MatchResponse,
} from "@/lib/api";
import {cn} from "@/lib/utils";

// =============================================================================
// Components
// =============================================================================

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: string;
  description: string;
}

function MetricCard({title, value, icon, description}: MetricCardProps) {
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

/** Histogram showing distribution of best match scores across all sessions */
function BestMatchHistogram({metrics}: { metrics: GlobalMetrics | null }) {
  // Define histogram buckets: 0-20%, 20-40%, 40-60%, 60-80%, 80-100%
  const buckets = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    if (metrics?.appleMetrics?.scoreDistribution) {
      metrics.appleMetrics.scoreDistribution.forEach((count, i) => counts[i] += count);
    }
    if (metrics?.orangeMetrics?.scoreDistribution) {
      metrics.orangeMetrics.scoreDistribution.forEach((count, i) => counts[i] += count);
    }
    return counts;
  }, [metrics]);

  const totalSessions = useMemo(() => buckets.reduce((a, b) => a + b, 0), [buckets]);
  const maxCount = Math.max(...buckets, 1);

  // Calculate adaptive Y-axis ticks
  const yTicks = useMemo(() => {
    if (maxCount <= 5) {
      return Array.from({length: maxCount + 1}, (_, i) => i).reverse();
    }
    const step = Math.ceil(maxCount / 5);
    return Array.from({length: 6}, (_, i) => i * step).reverse();
  }, [maxCount]);

  const bucketLabels = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"];
  const bucketColors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-lime-500",
    "bg-green-500",
  ];

  if (totalSessions === 0) {
    return (
        <div className="flex h-full items-center justify-center text-muted">
          <p className="text-sm">Run matchmaking sessions to see the distribution of best match
            scores</p>
        </div>
    );
  }

  return (
      <div className="flex flex-col space-y-4">
        <div className="flex items-start gap-4">
          {/* Y-Axis labels */}
          <div className="flex h-40 flex-col justify-between pb-6 text-[10px] font-mono text-muted">
            {yTicks.map(tick => (
                <span key={tick} className="flex h-0 items-center justify-end pr-1">
                  {tick}
                </span>
            ))}
          </div>

          <div className="flex-1 space-y-3">
            {/* Histogram area */}
            <div
                className="relative flex h-40 items-end justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800">
              {/* Grid lines */}
              <div className="absolute inset-0 flex flex-col justify-between">
                {yTicks.map(tick => (
                    <div key={tick}
                         className="w-full border-t border-zinc-100/50 dark:border-zinc-800/50"/>
                ))}
              </div>

              {buckets.map((count, i) => (
                  <div key={i}
                       className="group relative z-10 flex flex-1 flex-col items-center justify-end h-full">
                    {/* Tooltip-like count on hover */}
                    <span
                        className="mb-1 text-[10px] font-bold opacity-0 transition-opacity group-hover:opacity-100">
                      {count}
                    </span>
                    <div
                        className={cn(
                            "w-full rounded-t-sm shadow-sm transition-all duration-500",
                            bucketColors[i]
                        )}
                        style={{
                          height: `${(count / Math.max(...yTicks, 1)) * 100}%`,
                          minHeight: count > 0 ? "4px" : "0"
                        }}
                    />
                  </div>
              ))}
            </div>

            {/* X-Axis labels */}
            <div className="flex justify-between gap-2">
              {bucketLabels.map((label, i) => (
                  <div key={i} className="flex-1 text-center text-[10px] text-muted">
                    {label}
                  </div>
              ))}
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-muted">
          Total sessions: {totalSessions}
        </div>
      </div>
  );
}

/** Computed metrics from session history */
function useSessionMetrics(sessionHistory: SessionResult[]) {
  return useMemo(() => {
    if (sessionHistory.length === 0) {
      return {
        totalSessions: 0,
        avgBestMatch: 0,
        successRate: 0,
        avgResponseTime: 0,
        bestEver: 0,
        appleSessionCount: 0,
        orangeSessionCount: 0,
      };
    }

    const scores = sessionHistory.map((s) => s.bestMatchScore);
    const avgBestMatch = scores.reduce((a, b) => a + b, 0) / scores.length;
    const successRate = scores.filter((s) => s >= 0.8).length / scores.length;
    const avgResponseTime = sessionHistory.reduce((a, s) => a + s.responseTimeMs, 0)
        / sessionHistory.length;
    const bestEver = Math.max(...scores);
    const appleSessionCount = sessionHistory.filter((s) => s.fruitType === "apple").length;
    const orangeSessionCount = sessionHistory.filter((s) => s.fruitType === "orange").length;

    return {
      totalSessions: sessionHistory.length,
      avgBestMatch,
      successRate,
      avgResponseTime,
      bestEver,
      appleSessionCount,
      orangeSessionCount,
    };
  }, [sessionHistory]);
}

function LoadingSpinner() {
  return (
      <div className="flex items-center justify-center">
        <div
            className="h-8 w-8 animate-spin rounded-full border-4 border-zinc-300 border-t-zinc-600 dark:border-zinc-600 dark:border-t-zinc-300"/>
      </div>
  );
}

function FruitTypeSelector({
  onSelect,
  disabled,
}: {
  onSelect: (type: "apple" | "orange") => void;
  disabled: boolean;
}) {
  return (
      <div className="flex flex-col items-center gap-4">
        <p className="text-lg text-muted">Choose a fruit type to start matchmaking:</p>
        <div className="flex gap-4">
          <button
              onClick={() => onSelect("apple")}
              disabled={disabled}
              className="btn-primary flex items-center gap-2 px-6 py-3 text-lg disabled:opacity-50"
          >
            <span className="text-2xl">🍎</span>
            New Apple
          </button>
          <button
              onClick={() => onSelect("orange")}
              disabled={disabled}
              className="btn-primary flex items-center gap-2 px-6 py-3 text-lg disabled:opacity-50"
          >
            <span className="text-2xl">🍊</span>
            New Orange
          </button>
        </div>
      </div>
  );
}

function ChatPanel() {
  const conversation = useMatchmakingStore((state) => state.conversation);
  const isLoading = useMatchmakingStore((state) => state.isLoading);
  const isStreaming = useMatchmakingStore((state) => state.isStreaming);

  if (isLoading) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-4">
          <LoadingSpinner/>
          <p className="text-muted">Finding your perfect match...</p>
        </div>
    );
  }

  if (!conversation) {
    return (
        <div className="flex h-full items-center justify-center text-muted">
          <p>Start a new conversation to see the matchmaking magic! ✨</p>
        </div>
    );
  }

  const {fruit, consultantResponse, responseTimeMs} = conversation;
  const fruitEmoji = fruit.type === "apple" ? "🍎" : "🍊";
  const oppositeEmoji = fruit.type === "apple" ? "🍊" : "🍎";

  return (
      <div className="flex h-full flex-col gap-4 overflow-y-auto">
        {/* Fruit's Introduction */}
        <div className="rounded-lg bg-zinc-100 p-4 dark:bg-zinc-800">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-2xl">{fruitEmoji}</span>
            <span className="font-semibold">New {fruit.type} arrives...</span>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <p className="mb-1 font-medium text-muted">About me:</p>
              <p className="italic">&ldquo;{fruit.rawCommunication.attributesText}&rdquo;</p>
            </div>
            <div>
              <p className="mb-1 font-medium text-muted">What I&apos;m looking for:</p>
              <p className="italic">&ldquo;{fruit.rawCommunication.preferencesText}&rdquo;</p>
            </div>
          </div>
        </div>

        {/* Matchmaker Response */}
        <div className="rounded-lg bg-pink-50 p-4 dark:bg-pink-950/30">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-2xl">💘</span>
            <span className="font-semibold">Romantic Matchmaker</span>
            {isStreaming && (
                <span
                    className="ml-2 inline-flex items-center gap-1 text-xs text-pink-600 dark:text-pink-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-pink-500"></span>
                  typing...
                </span>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm">
            {consultantResponse}
            {isStreaming && <span className="animate-pulse">▊</span>}
          </p>
        </div>

        {/* Response Time */}
        <div className="text-right text-xs text-muted">
          {isStreaming ? "Streaming..." : `Response time: ${responseTimeMs}ms`}
        </div>
      </div>
  );
}

function AttributeDisplay({attributes}: { attributes: FruitAttributes }) {
  const items = [
    {label: "Size", value: attributes.size?.toFixed(1) ?? "?", icon: "📏"},
    {label: "Weight", value: `${attributes.weight ?? "?"}g`, icon: "⚖️"},
    {label: "Shine", value: formatShineFactor(attributes.shineFactor), icon: "✨"},
    {label: "Stem", value: formatBoolean(attributes.hasStem, "Yes", "No"), icon: "🌿"},
    {label: "Leaf", value: formatBoolean(attributes.hasLeaf, "Yes", "No"), icon: "🍃"},
    {
      label: "Worm-free",
      value: formatBoolean(!attributes.hasWorm, "Yes", "No"),
      icon: "🐛",
      highlight: attributes.hasWorm
    },
    {
      label: "Organic",
      value: formatBoolean(!attributes.hasChemicals, "Yes", "No"),
      icon: "🚜",
      highlight: attributes.hasChemicals
    },
  ];

  return (
      <div
          className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-zinc-100 py-3 dark:border-zinc-800">
        {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-muted">
                <span className="w-4 text-center">{item.icon}</span>
                <span>{item.label}</span>
              </div>
              <span className={cn(
                  "font-semibold",
                  item.highlight ? "text-red-500 font-bold" : "text-zinc-700 dark:text-zinc-300"
              )}>
            {item.value}
          </span>
            </div>
        ))}
      </div>
  );
}

function MatchCard({match, rank}: { match: MatchResponse; rank: number }) {
  const scoreColor = getScoreColor(match.mutualScore);
  const hasViolations = match.totalViolations > 0;

  return (
      <div className={cn(
          "group relative overflow-hidden rounded-2xl border-2 transition-all duration-300 hover:shadow-lg",
          hasViolations
              ? "border-red-100 bg-red-50/20 hover:border-red-200 dark:border-red-900/20 dark:bg-red-900/5 dark:hover:border-red-800/40"
              : "border-zinc-100 bg-white hover:border-zinc-200 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
      )}>
        {/* Rank Badge */}
        <div
            className="absolute left-0 top-0 flex h-6 w-8 items-center justify-center rounded-br-xl bg-zinc-900 text-[10px] font-black text-white dark:bg-zinc-100 dark:text-zinc-900">
          #{rank}
        </div>

        <div className="p-5">
          {/* Header Area */}
          <div className="mb-4 flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-50 text-4xl shadow-inner dark:bg-zinc-800/50">
                {match.attributes.emoji || (match.candidateId.includes('apple') ? '🍎' : '🍊')}
              </div>
              <div>
                <h4 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {match.attributes.variety || "Unknown Variety"}
                </h4>
                <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] font-mono text-muted uppercase tracking-tighter">
                  ID: {match.candidateId.split(":")[1]?.slice(0, 8) ?? match.candidateId.slice(0,
                    8)}
                </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end">
              <div className={cn("text-3xl font-black leading-none", scoreColor)}>
                {formatScore(match.mutualScore)}
              </div>
              <div className="mt-1 text-[9px] font-bold uppercase tracking-widest text-muted">
                Compatibility
              </div>
            </div>
          </div>

          {/* Attributes */}
          <AttributeDisplay attributes={match.attributes}/>

          {/* Violations Status Footer */}
          <div className={cn(
              "mt-4 flex items-center justify-between rounded-xl p-3 transition-colors",
              hasViolations
                  ? "bg-red-500 text-white shadow-md shadow-red-200 dark:shadow-none"
                  : "bg-zinc-50 text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-400"
          )}>
            <div className="flex items-center gap-2">
              <span className="text-base">{hasViolations ? "🚫" : "✨"}</span>
              <span className={cn(
                  "text-xs font-bold uppercase tracking-wide",
                  hasViolations ? "text-white" : "text-zinc-500 dark:text-zinc-400"
              )}>
                {hasViolations ? "Dealbreakers Found" : "Perfect match criteria"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={cn(
                  "text-xl font-black",
                  hasViolations ? "text-white" : "text-zinc-900 dark:text-zinc-100"
              )}>
                {match.totalViolations}
              </span>
              <span className={cn(
                  "text-[9px] font-black uppercase tracking-tighter",
                  hasViolations ? "text-red-100" : "text-zinc-400"
              )}>
                Violations
              </span>
            </div>
          </div>
        </div>
      </div>
  );
}

function MatchesPanel() {
  const conversation = useMatchmakingStore((state) => state.conversation);
  const isLoading = useMatchmakingStore((state) => state.isLoading);
  const isStreaming = useMatchmakingStore((state) => state.isStreaming);

  if (isLoading) {
    return (
        <div className="flex h-full items-center justify-center">
          <LoadingSpinner/>
        </div>
    );
  }

  if (!conversation || conversation.matches.length === 0) {
    return (
        <div className="flex h-full items-center justify-center text-muted">
          <p>No matches yet. Start a conversation!</p>
        </div>
    );
  }

  const {matches, fruit} = conversation;
  const oppositeType = fruit.type === "apple" ? "oranges" : "apples";

  return (
      <div className="flex h-full flex-col gap-4 overflow-y-auto">
        <div className="text-sm text-muted">
          Top {matches.length} {oppositeType} for this {fruit.type}:
          {isStreaming && (
              <span className="ml-2 text-pink-600 dark:text-pink-400">
                (consultant is analyzing...)
              </span>
          )}
        </div>
        {matches.map((match, index) => (
            <MatchCard key={match.candidateId} match={match} rank={index + 1}/>
        ))}
      </div>
  );
}

// =============================================================================
// Page
// =============================================================================

export default function DashboardPage() {
  const [showFruitSelector, setShowFruitSelector] = useState(false);
  const conversation = useMatchmakingStore((state) => state.conversation);
  const isLoading = useMatchmakingStore((state) => state.isLoading);
  const error = useMatchmakingStore((state) => state.error);
  const isSeeding = useMatchmakingStore((state) => state.isSeeding);
  const seedError = useMatchmakingStore((state) => state.seedError);
  const metrics = useMatchmakingStore((state) => state.metrics);
  const sessionHistory = useMatchmakingStore((state) => state.sessionHistory);
  const startNewConversation = useMatchmakingStore((state) => state.startNewConversation);
  const clearConversation = useMatchmakingStore((state) => state.clearConversation);
  const seedDatabase = useMatchmakingStore((state) => state.seedDatabase);
  const clearDatabase = useMatchmakingStore((state) => state.clearDatabase);
  const fetchMetrics = useMatchmakingStore((state) => state.fetchMetrics);
  const clearSessionHistory = useMatchmakingStore((state) => state.clearSessionHistory);

  // Compute session metrics from history
  const sessionMetrics = useSessionMetrics(sessionHistory);

  // Fetch metrics on mount and after seeding
  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  const handleNewConversation = async (type: "apple" | "orange") => {
    setShowFruitSelector(false);
    await startNewConversation(type);
    // Refresh metrics after new conversation
    await fetchMetrics();
  };

  const handleSeedDatabase = async () => {
    await seedDatabase();
    await fetchMetrics();
  };

  const handleClearDatabase = async () => {
    await clearDatabase();
    await fetchMetrics();
  };

  return (
      <div className="min-h-screen">
        {/* Header */}
        <header
            className="border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="mx-auto max-w-7xl px-6 py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  🍎 Fruit Matchmaking 🍊
                </h1>
                <p className="mt-1 text-sm text-muted">
                  Creating perfect pears, one match at a time
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                    onClick={handleSeedDatabase}
                    disabled={isSeeding}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {isSeeding ? "Seeding..." : "Seed DB"}
                </button>
                <button
                    onClick={handleClearDatabase}
                    disabled={isSeeding}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {isSeeding ? "Clearing..." : "Clear DB"}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-7xl px-6 py-8">
          {/* Error Display */}
          {(error || seedError) && (
              <div
                  className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400">
                <p className="font-medium">Error</p>
                <p className="text-sm">{error || seedError}</p>
              </div>
          )}

          {/* Fruit Selector Modal */}
          {showFruitSelector && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                <div className="rounded-xl bg-white p-8 shadow-xl dark:bg-zinc-900">
                  <h2 className="mb-6 text-center text-xl font-bold">Start New Matchmaking</h2>
                  <FruitTypeSelector
                      onSelect={handleNewConversation}
                      disabled={isLoading}
                  />
                  <button
                      onClick={() => setShowFruitSelector(false)}
                      className="mt-6 w-full text-center text-sm text-muted hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    Cancel
                  </button>
                </div>
              </div>
          )}

          {/* Algorithm Performance - Aggregated Expert Metrics */}
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">🏆 Algorithm Performance</h2>
              {sessionHistory.length > 0 && (
                  <button
                      onClick={clearSessionHistory}
                      className="text-xs text-muted hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    Clear Session History
                  </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-6">
              <MetricCard
                  title="Sessions Run"
                  value={sessionMetrics.totalSessions}
                  icon="🔄"
                  description="Total matchmaking sessions"
              />
              <MetricCard
                  title="Success Rate"
                  value={sessionMetrics.totalSessions > 0 ? formatScore(sessionMetrics.successRate)
                      : "—"}
                  icon="✅"
                  description="Matches ≥80% score"
              />
              <MetricCard
                  title="Avg Best Match"
                  value={sessionMetrics.totalSessions > 0 ? formatScore(sessionMetrics.avgBestMatch)
                      : "—"}
                  icon="💯"
                  description="Mean top match score"
              />
              <MetricCard
                  title="Best Ever"
                  value={sessionMetrics.totalSessions > 0 ? formatScore(sessionMetrics.bestEver)
                      : "—"}
                  icon="🏅"
                  description="Highest match achieved"
              />
              <MetricCard
                  title="Avg Response"
                  value={sessionMetrics.totalSessions > 0 ? `${Math.round(
                      sessionMetrics.avgResponseTime)}ms` : "—"}
                  icon="⚡"
                  description="Mean processing time"
              />
              <MetricCard
                  title="🍎 / 🍊 Split"
                  value={sessionMetrics.totalSessions > 0
                      ? `${sessionMetrics.appleSessionCount} / ${sessionMetrics.orangeSessionCount}`
                      : "—"}
                  icon="📊"
                  description="Sessions by fruit type"
              />
            </div>
          </section>

          {/* Global Metrics Section */}
          <section className="mb-8">
            <h2 className="mb-4 text-lg font-semibold">Database Overview</h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                  title="Total Apples"
                  value={metrics?.counts.apples ?? 0}
                  icon="🍎"
                  description="Apples in database"
              />
              <MetricCard
                  title="Total Oranges"
                  value={metrics?.counts.oranges ?? 0}
                  icon="🍊"
                  description="Oranges in database"
              />
              <MetricCard
                  title="Avg Apple Score"
                  value={metrics?.appleMetrics ? formatScore(metrics.appleMetrics.averageScore)
                      : "—"}
                  icon="📊"
                  description="Mean match quality"
              />
              <MetricCard
                  title="Avg Orange Score"
                  value={metrics?.orangeMetrics ? formatScore(metrics.orangeMetrics.averageScore)
                      : "—"}
                  icon="📈"
                  description="Mean match quality"
              />
            </div>
          </section>

          {/* Current Session Metrics */}
          <section className="mb-8">
            <h2 className="mb-4 text-lg font-semibold">Current Session</h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                  title="Fruit Type"
                  value={conversation?.fruit.type ?? "—"}
                  icon={conversation?.fruit.type === "apple" ? "🍎" : conversation?.fruit.type
                  === "orange" ? "🍊" : "🍐"}
                  description="Current incoming fruit"
              />
              <MetricCard
                  title="Matches Found"
                  value={conversation?.matches.length ?? 0}
                  icon="💕"
                  description="Potential matches"
              />
              <MetricCard
                  title="Top Score"
                  value={conversation?.matches[0] ? formatScore(conversation.matches[0].mutualScore)
                      : "—"}
                  icon="⭐"
                  description="Best match compatibility"
              />
              <MetricCard
                  title="Response Time"
                  value={conversation ? `${conversation.responseTimeMs}ms` : "—"}
                  icon="⚡"
                  description="Total processing time"
              />
            </div>
          </section>

          {/* Best Match Distribution - Histogram across all sessions */}
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">📊 Best Match Score Distribution</h2>
            </div>
            <div className="card min-h-[200px]">
              <h3 className="mb-4 font-medium text-muted text-sm">
                Distribution of Best Match Scores Across All Sessions
              </h3>
              <BestMatchHistogram metrics={metrics}/>
            </div>
          </section>

          {/* Visualization Section - Two Panel Layout */}
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Matchmaking Conversation</h2>
              <div className="flex items-center gap-3">
                {conversation && (
                    <button
                        onClick={clearConversation}
                        className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Clear Chat
                    </button>
                )}
                <button
                    onClick={() => setShowFruitSelector(true)}
                    disabled={isLoading}
                    className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-1.5 text-sm font-medium text-zinc-50 hover:bg-zinc-900/90 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-50/90 transition-colors"
                >
                  New Conversation
                </button>
              </div>
            </div>

            {!conversation && !isLoading ? (
                <div className="card flex min-h-[400px] items-center justify-center">
                  <FruitTypeSelector
                      onSelect={handleNewConversation}
                      disabled={isLoading}
                  />
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* Chat Panel */}
                  <div className="card min-h-[400px]">
                    <h3 className="mb-4 font-medium">💬 Conversation</h3>
                    <ChatPanel/>
                  </div>

                  {/* Matches Panel */}
                  <div className="card min-h-[400px]">
                    <h3 className="mb-4 font-medium">🎯 Top Matches</h3>
                    <MatchesPanel/>
                  </div>
                </div>
            )}
          </section>

        </main>
      </div>
  );
}

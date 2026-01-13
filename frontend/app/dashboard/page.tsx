"use client";

import {useEffect, useState} from "react";
import {useMatchmakingStore} from "@/lib/store";
import {
  formatBoolean,
  formatScore,
  formatShineFactor,
  type FruitAttributes,
  getScoreBgColor,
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
  return (
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-muted">Size:</span>{" "}
          <span className="font-medium">{attributes.size?.toFixed(1) ?? "?"}</span>
        </div>
        <div>
          <span className="text-muted">Weight:</span>{" "}
          <span className="font-medium">{attributes.weight ?? "?"}g</span>
        </div>
        <div>
          <span className="text-muted">Shine:</span>{" "}
          <span className="font-medium">{formatShineFactor(attributes.shineFactor)}</span>
        </div>
        <div>
          <span className="text-muted">Stem:</span>{" "}
          <span className="font-medium">
          {formatBoolean(attributes.hasStem, "Yes", "No")}
        </span>
        </div>
        <div>
          <span className="text-muted">Leaf:</span>{" "}
          <span className="font-medium">
          {formatBoolean(attributes.hasLeaf, "Yes", "No")}
        </span>
        </div>
        <div>
          <span className="text-muted">Worm:</span>{" "}
          <span className="font-medium">
          {formatBoolean(attributes.hasWorm, "🐛 Yes", "✓ No")}
        </span>
        </div>
        <div className="col-span-2">
          <span className="text-muted">Chemicals:</span>{" "}
          <span className="font-medium">
          {formatBoolean(attributes.hasChemicals, "Treated", "Organic")}
        </span>
        </div>
      </div>
  );
}

function MatchCard({match, rank}: { match: MatchResponse; rank: number }) {
  const scoreColor = getScoreColor(match.mutualScore);
  const scoreBg = getScoreBgColor(match.mutualScore);

  return (
      <div className={cn("rounded-lg border p-4", scoreBg)}>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
          <span
              className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold dark:bg-zinc-700">
            {rank}
          </span>
            <span className="text-sm font-medium">Match #{rank}</span>
          </div>
          <div className={cn("text-lg font-bold", scoreColor)}>
            {formatScore(match.mutualScore)}
          </div>
        </div>

        <AttributeDisplay attributes={match.attributes}/>

        <div
            className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-3 text-xs dark:border-zinc-700">
          <div>
            <span className="text-muted">Violations:</span>{" "}
            <span className={match.totalViolations > 0 ? "text-red-500" : "text-green-500"}>
            {match.totalViolations}
          </span>
          </div>
          <div className="text-muted">
            ID: {match.candidateId.split(":")[1]?.slice(0, 8) ?? match.candidateId.slice(0, 8)}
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
  const startNewConversation = useMatchmakingStore((state) => state.startNewConversation);
  const clearConversation = useMatchmakingStore((state) => state.clearConversation);
  const seedDatabase = useMatchmakingStore((state) => state.seedDatabase);
  const fetchMetrics = useMatchmakingStore((state) => state.fetchMetrics);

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
                {conversation && (
                    <button
                        onClick={clearConversation}
                        className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      Clear
                    </button>
                )}
                <button
                    onClick={() => setShowFruitSelector(true)}
                    disabled={isLoading}
                    className="btn-primary"
                >
                  New Conversation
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

          {/* Visualization Section - Two Panel Layout */}
          <section className="mb-8">
            <h2 className="mb-4 text-lg font-semibold">Matchmaking Conversation</h2>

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

          {/* Analytics Section */}
          <section>
            <h2 className="mb-4 text-lg font-semibold">Match Quality Analysis</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="card min-h-[200px]">
                <h3 className="mb-4 font-medium text-muted">Score Distribution</h3>
                {conversation?.matches.length ? (
                    <div className="space-y-2">
                      {conversation.matches.map((match, i) => (
                          <div key={match.candidateId} className="flex items-center gap-3">
                            <span className="w-16 text-sm text-muted">Match {i + 1}</span>
                            <div className="flex-1">
                              <div
                                  className="h-4 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all",
                                        match.mutualScore >= 0.8
                                            ? "bg-green-500"
                                            : match.mutualScore >= 0.5
                                                ? "bg-yellow-500"
                                                : "bg-red-500"
                                    )}
                                    style={{width: `${match.mutualScore * 100}%`}}
                                />
                              </div>
                            </div>
                            <span className="w-16 text-right text-sm font-medium">
                        {formatScore(match.mutualScore)}
                      </span>
                          </div>
                      ))}
                    </div>
                ) : (
                    <div className="flex h-full items-center justify-center text-muted">
                      <p className="text-sm">Start a conversation to see score distribution</p>
                    </div>
                )}
              </div>
              <div className="card min-h-[200px]">
                <h3 className="mb-4 font-medium text-muted">Violation Summary</h3>
                {conversation?.matches.length ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-center">
                        <div className="rounded-lg bg-green-100 p-4 dark:bg-green-900/30">
                          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                            {conversation.matches.filter((m) => m.totalViolations === 0).length}
                          </p>
                          <p className="text-sm text-muted">Perfect Matches</p>
                        </div>
                        <div className="rounded-lg bg-yellow-100 p-4 dark:bg-yellow-900/30">
                          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                            {conversation.matches.filter((m) => m.totalViolations > 0).length}
                          </p>
                          <p className="text-sm text-muted">With Violations</p>
                        </div>
                      </div>
                      <div className="text-center text-sm text-muted">
                        Average violations per match:{" "}
                        <span className="font-medium">
                      {(
                          conversation.matches.reduce((sum, m) => sum + m.totalViolations, 0) /
                          conversation.matches.length
                      ).toFixed(1)}
                    </span>
                      </div>
                    </div>
                ) : (
                    <div className="flex h-full items-center justify-center text-muted">
                      <p className="text-sm">Start a conversation to see violation summary</p>
                    </div>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
  );
}

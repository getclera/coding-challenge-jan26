"use client";

import { Suspense, useState, useEffect } from "react";
import { Effect } from "effect";
import { generateNewApple, generateNewOrange, type EdgeFunctionResponse, getDashboardAnalytics, getAllMatches } from "@/lib/api";
import { ConversationVisualizer } from "@/components/conversation-visualizer";
import { runEffect } from "@/lib/utils";
import { MetricsDashboard } from "@/components/metrics-dashboard";
import { MatchCard } from "@/components/match-card";

export default function DashboardPage() {
  const [activeConversation, setActiveConversation] = useState<EdgeFunctionResponse | null>(null);
  const [conversationType, setConversationType] = useState<"apple" | "orange">("apple");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<any>(null);

  // Load dashboard data
  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch("http://localhost:54321/api/stats");
        const data = await response.json();
        setMetrics({
          totalApples: data.totalApples,
          totalOranges: data.totalOranges,
          totalMatches: data.totalMatches,
          verifiedFruits: 40,
          generatedFruits: data.totalApples + data.totalOranges - 40,
        });
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      }
    }
    loadData();
    const interval = setInterval(loadData, 5000); // Refresh every 5s
    return () => clearInterval(interval);
  }, []);

  const handleNewConversation = async (type: "apple" | "orange") => {
    setIsGenerating(true);
    setError(null);
    setConversationType(type);
    setActiveConversation(null);

    try {
      const effect = type === "apple" ? generateNewApple() : generateNewOrange();
      const response = await runEffect(effect);

      setActiveConversation(response);
    } catch (err) {
      console.error("Failed to generate conversation:", err);
      setError(err instanceof Error ? err.message : "Failed to generate conversation");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="bg-gradient-to-r from-red-600 via-orange-500 to-green-600 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
                Matchmaking Dashboard
              </h1>
              <p className="mt-1 text-sm text-muted">
                Creating perfect pears with AI-powered decision making
              </p>
            </div>
            <div className="flex items-center gap-3">
              <a
                href="/dashboard/inspect"
                className="btn-secondary flex items-center gap-2"
              >
                <span>🔍</span>
                <span>Inspect Pairings</span>
              </a>
              <button
                onClick={() => handleNewConversation("apple")}
                disabled={isGenerating}
                className="btn-primary flex items-center gap-2"
              >
                <span>🍎</span>
                <span>New Apple</span>
              </button>
              <button
                onClick={() => handleNewConversation("orange")}
                disabled={isGenerating}
                className="btn-secondary flex items-center gap-2"
              >
                <span>🍊</span>
                <span>New Orange</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-lg border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/20 dark:text-red-400">
            <span className="mr-2">⚠️</span>
            {error}
          </div>
        )}

        {/* Metrics Section */}
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-semibold">System Overview</h2>
          {metrics ? (
            <MetricsDashboard data={metrics} />
          ) : (
            <MetricsSkeleton />
          )}
        </section>

        {/* Match Statistics */}
        {activeConversation?.statistics && (
          <section className="mb-8">
            <h2 className="mb-4 text-xl font-semibold">Match Statistics</h2>
            <div className="card">
              <div className="mb-4">
                <p className="text-sm text-muted">
                  Statistics from the last matchmaking run ({activeConversation.totalCandidates} candidates evaluated)
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {Object.entries(activeConversation.statistics).map(([action, count]) => (
                  <div
                    key={action}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800/50"
                  >
                    <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {count}
                    </div>
                    <div className="mt-1 text-xs font-medium uppercase tracking-wide text-muted">
                      {action}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Conversation Visualization */}
        <section className="mb-8">
          <h2 className="mb-4 text-xl font-semibold">Live Matchmaking</h2>
          <ConversationVisualizer
            response={activeConversation}
            type={conversationType}
            isGenerating={isGenerating}
          />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white/50 py-6 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="mx-auto max-w-7xl px-6 text-center text-sm text-muted">
          <p className="font-medium">🎯 Decision Matrix Powered Matchmaking</p>
          <p className="mt-1">
            Backend: SurrealDB + Edge Functions + LLM | Frontend: Next.js + React + Zustand
          </p>
        </div>
      </footer>
    </div>
  );
}

function MetricsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="metric-card animate-pulse">
          <div className="h-8 w-8 rounded-full bg-zinc-200 dark:bg-zinc-700" />
          <div className="mt-4 h-10 w-24 rounded bg-zinc-200 dark:bg-zinc-700" />
          <div className="mt-2 h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-700" />
        </div>
      ))}
    </div>
  );
}


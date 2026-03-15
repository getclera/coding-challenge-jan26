"use client";

import { useState, useEffect, useMemo } from "react";
import { Effect } from "effect";
import { generateNewApple, generateNewOrange } from "@/lib/api";
import { runEffect } from "@/lib/utils";
import { DecisionMetricsHeader } from "@/components/decision-metrics-header";
import { ExpandableMatchTable } from "@/components/expandable-match-table";
import { MatchFilters } from "@/components/match-filters";
import type { Match } from "@/types/fruit";

export default function DashboardPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter states
  const [nameFilter, setNameFilter] = useState("");
  const [selectedDecisions, setSelectedDecisions] = useState<string[]>([
    "STRONG_RECOMMEND",
    "RECOMMEND",
    "CAUTIOUS_RECOMMEND",
    "MODERATE_MATCH",
    "TENTATIVE",
    "SOFT_REJECT",
    "HOLD",
    "REJECT",
    "UNKNOWN",
  ]);
  const [sortBy, setSortBy] = useState("score-desc");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 15;

  // Metrics
  const [totalMatches, setTotalMatches] = useState(0);
  const [decisionCounts, setDecisionCounts] = useState<Record<string, number>>({});
  const [meanCompleteness, setMeanCompleteness] = useState(0);

  // Load all data
  const loadData = async () => {
    try {
      // Fetch matches
      const matchesResponse = await fetch("http://localhost:54321/api/matches");
      const matchesData = await matchesResponse.json();
      const matchesList = Array.isArray(matchesData) ? matchesData : [];
      setMatches(matchesList);

      // Calculate metrics
      calculateMetrics(matchesList);

      setLoading(false);
    } catch (err) {
      console.error("Failed to load data:", err);
      setError("Failed to load dashboard data");
      setLoading(false);
    }
  };

  // Calculate metrics from matches
  const calculateMetrics = (matchesList: Match[]) => {
    const total = matchesList.length;
    setTotalMatches(total);

    // Count decisions
    const counts: Record<string, number> = {};
    let totalCompleteness = 0;
    let completenessCount = 0;

    matchesList.forEach((match: any) => {
      const action = match.decision?.action || "UNKNOWN";
      counts[action] = (counts[action] || 0) + 1;

      if (match.combinedCompleteness !== undefined && match.combinedCompleteness !== null) {
        totalCompleteness += match.combinedCompleteness;
        completenessCount++;
      }
    });

    setDecisionCounts(counts);
    setMeanCompleteness(completenessCount > 0 ? totalCompleteness / completenessCount : 0);
  };

  // Initial load
  useEffect(() => {
    loadData();

    // Poll for updates every 5 seconds
    const interval = setInterval(() => {
      loadData();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [nameFilter, selectedDecisions, sortBy]);

  // Filter and sort matches
  const filteredAndSortedMatches = useMemo(() => {
    let filtered = matches;

    // Filter by name
    if (nameFilter.trim()) {
      const searchTerm = nameFilter.toLowerCase();
      filtered = filtered.filter((match) => {
        const appleName = match.apple?.name?.toLowerCase() || "";
        const orangeName = match.orange?.name?.toLowerCase() || "";
        const matchId = match.id?.toLowerCase() || "";
        const appleId = match.appleId?.toLowerCase() || "";
        const orangeId = match.orangeId?.toLowerCase() || "";

        return (
          appleName.includes(searchTerm) ||
          orangeName.includes(searchTerm) ||
          matchId.includes(searchTerm) ||
          appleId.includes(searchTerm) ||
          orangeId.includes(searchTerm)
        );
      });
    }

    // Filter by decision
    if (selectedDecisions.length > 0) {
      filtered = filtered.filter((match: any) => {
        const action = match.decision?.action || "UNKNOWN";
        return selectedDecisions.includes(action);
      });
    }

    // Sort
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-desc":
        sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case "date-asc":
        sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      case "score-desc":
        sorted.sort((a, b) => (b.mutualScore || 0) - (a.mutualScore || 0));
        break;
      case "score-asc":
        sorted.sort((a, b) => (a.mutualScore || 0) - (b.mutualScore || 0));
        break;
      case "completeness-desc":
        sorted.sort((a, b) => (b.combinedCompleteness || 0) - (a.combinedCompleteness || 0));
        break;
      case "completeness-asc":
        sorted.sort((a, b) => (a.combinedCompleteness || 0) - (b.combinedCompleteness || 0));
        break;
    }

    return sorted;
  }, [matches, nameFilter, selectedDecisions, sortBy]);

  // Paginate filtered results
  const paginatedMatches = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredAndSortedMatches.slice(startIndex, endIndex);
  }, [filteredAndSortedMatches, currentPage, ITEMS_PER_PAGE]);

  // Calculate total pages
  const totalPages = Math.ceil(filteredAndSortedMatches.length / ITEMS_PER_PAGE);

  // Handle fruit generation
  const handleGenerateFruit = async (type: "apple" | "orange") => {
    setIsGenerating(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const effect = type === "apple" ? generateNewApple() : generateNewOrange();
      const response = await runEffect(effect);

      if (response.success) {
        setSuccessMessage(
          `🎉 Successfully generated new ${type}! Found ${response.allMatches?.length || 0} matches.`
        );

        // Reload data to show new fruit and matches
        await loadData();

        // Auto-dismiss success message after 5 seconds
        setTimeout(() => setSuccessMessage(null), 5000);
      }
    } catch (err) {
      console.error(`Failed to generate ${type}:`, err);
      setError(err instanceof Error ? err.message : `Failed to generate ${type}`);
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
                AI-powered fruit pairing with decision matrix analysis
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleGenerateFruit("apple")}
                disabled={isGenerating}
                className="btn-primary flex items-center gap-2"
              >
                <span>🍎</span>
                <span>New Apple</span>
              </button>
              <button
                onClick={() => handleGenerateFruit("orange")}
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
        {/* Messages */}
        {error && (
          <div className="mb-6 rounded-lg border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/20 dark:text-red-400">
            <span className="mr-2">⚠️</span>
            {error}
          </div>
        )}

        {successMessage && (
          <div className="mb-6 rounded-lg border-2 border-green-300 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-950/20 dark:text-green-400">
            {successMessage}
          </div>
        )}

        {isGenerating && (
          <div className="mb-6 rounded-lg border-2 border-blue-300 bg-blue-50 px-4 py-3 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-950/20 dark:text-blue-400">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600 dark:border-blue-700 dark:border-t-blue-400" />
              <span>Generating fruit and finding matches...</span>
            </div>
          </div>
        )}

        {/* Metrics Section */}
        <section className="mb-8">
          <DecisionMetricsHeader
            totalMatches={totalMatches}
            decisionCounts={decisionCounts}
            meanCompleteness={meanCompleteness}
          />
        </section>

        {/* Filters Section */}
        <section className="mb-8">
          <MatchFilters
            nameFilter={nameFilter}
            onNameFilterChange={setNameFilter}
            selectedDecisions={selectedDecisions}
            onDecisionsChange={setSelectedDecisions}
            sortBy={sortBy}
            onSortChange={setSortBy}
          />
        </section>

        {/* Matches Table */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              All Matches ({filteredAndSortedMatches.length})
            </h2>
            {filteredAndSortedMatches.length < totalMatches && (
              <span className="text-sm text-muted">
                Filtered: {filteredAndSortedMatches.length} of {totalMatches} total
              </span>
            )}
          </div>

          <ExpandableMatchTable matches={paginatedMatches} loading={loading} />

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              >
                ← Previous
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  // Show first page, last page, current page, and pages around current
                  const showPage =
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1);

                  const showEllipsis =
                    (page === currentPage - 2 && currentPage > 3) ||
                    (page === currentPage + 2 && currentPage < totalPages - 2);

                  if (showEllipsis) {
                    return (
                      <span key={page} className="px-2 text-muted">
                        ...
                      </span>
                    );
                  }

                  if (!showPage) return null;

                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-[40px] rounded-lg border px-3 py-2 text-sm font-medium ${
                        currentPage === page
                          ? "border-blue-500 bg-blue-500 text-white dark:border-blue-600 dark:bg-blue-600"
                          : "border-zinc-300 bg-white hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              >
                Next →
              </button>

              <span className="ml-4 text-sm text-muted">
                Page {currentPage} of {totalPages} ({filteredAndSortedMatches.length} matches)
              </span>
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white/50 py-6 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="mx-auto max-w-7xl px-6 text-center text-sm text-muted">
          <p className="font-medium">🎯 Decision Matrix Powered Matchmaking</p>
          <p className="mt-1">
            Backend: SurrealDB + Edge Functions + LLM | Frontend: Next.js + React
          </p>
          <p className="mt-1 text-xs">
            Auto-refreshes every 5 seconds • Completeness threshold: 80%
          </p>
        </div>
      </footer>
    </div>
  );
}

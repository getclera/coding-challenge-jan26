"use client";

import { useState, useEffect } from "react";
import { MatchComparisonCard } from "@/components/match-comparison-card";
import type { Fruit, Match } from "@/types/fruit";

export default function InspectPage() {
  const [fruits, setFruits] = useState<Fruit[]>([]);
  const [selectedFruit, setSelectedFruit] = useState<Fruit | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState<"all" | "verified" | "generated">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const matchesPerPage = 5;

  // Load all fruits on mount
  useEffect(() => {
    async function loadFruits() {
      try {
        const response = await fetch("http://localhost:54321/api/fruits");
        const data = await response.json();

        // Ensure data is an array
        if (Array.isArray(data)) {
          setFruits(data);
        } else {
          console.error("Expected array from /api/fruits, got:", data);
          setFruits([]);
        }
      } catch (error) {
        console.error("Failed to load fruits:", error);
        setFruits([]);
      } finally {
        setLoading(false);
      }
    }
    loadFruits();
  }, []);

  // Load matches when fruit is selected
  useEffect(() => {
    if (!selectedFruit) {
      setMatches([]);
      setCurrentPage(1);
      return;
    }

    async function loadMatches() {
      if (!selectedFruit) return;

      try {
        const response = await fetch(
          `http://localhost:54321/api/fruit/${selectedFruit.id}/matches`
        );
        const data = await response.json();

        // Ensure data is an array
        if (Array.isArray(data)) {
          setMatches(data);
        } else {
          console.error("Expected array from /api/fruit/*/matches, got:", data);
          setMatches([]);
        }
        setCurrentPage(1);  // Reset to first page when fruit changes
      } catch (error) {
        console.error("Failed to load matches:", error);
        setMatches([]);
      }
    }
    loadMatches();
  }, [selectedFruit]);

  const filteredFruits = fruits.filter((fruit) => {
    const matchesSearch =
      (fruit.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      fruit.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesVerified =
      verifiedFilter === "all" ||
      (verifiedFilter === "verified" && fruit.verified) ||
      (verifiedFilter === "generated" && !fruit.verified);

    return matchesSearch && matchesVerified;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="bg-gradient-to-r from-purple-600 via-pink-500 to-orange-600 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
                Inspect Pairings
              </h1>
              <p className="mt-1 text-sm text-muted">
                Browse fruits and view their match history
              </p>
            </div>
            <a
              href="/dashboard"
              className="btn-secondary"
            >
              ← Back to Live Matchmaking
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Fruit Selector */}
          <div className="lg:col-span-1">
            <div className="card sticky top-8">
              <h2 className="mb-4 text-lg font-semibold">Select a Fruit</h2>

              {/* Search */}
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="mb-3 w-full rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              />

              {/* Filter Buttons */}
              <div className="mb-4 flex gap-2">
                <button
                  onClick={() => setVerifiedFilter("all")}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    verifiedFilter === "all"
                      ? "bg-blue-500 text-white"
                      : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setVerifiedFilter("verified")}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    verifiedFilter === "verified"
                      ? "bg-green-500 text-white"
                      : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
                  }`}
                >
                  ✓ Verified
                </button>
                <button
                  onClick={() => setVerifiedFilter("generated")}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    verifiedFilter === "generated"
                      ? "bg-purple-500 text-white"
                      : "bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
                  }`}
                >
                  Generated
                </button>
              </div>

              {/* Fruit List */}
              <div className="max-h-[600px] space-y-2 overflow-y-auto">
                {loading ? (
                  <div className="text-center text-sm text-muted">
                    Loading fruits...
                  </div>
                ) : filteredFruits.length === 0 ? (
                  <div className="text-center text-sm text-muted">
                    No fruits found
                  </div>
                ) : (
                  filteredFruits.map((fruit) => (
                    <button
                      key={fruit.id}
                      onClick={() => setSelectedFruit(fruit)}
                      className={`w-full rounded-lg border p-3 text-left transition-all hover:shadow-md ${
                        selectedFruit?.id === fruit.id
                          ? "border-blue-500 bg-blue-50 dark:border-blue-600 dark:bg-blue-950"
                          : "border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">
                          {fruit.type === "apple" ? "🍎" : "🍊"}
                        </span>
                        <div className="flex-1">
                          <div className="font-medium">{fruit.name || `Unnamed ${fruit.type}`}</div>
                          <div className="text-xs text-muted">
                            {fruit.verified ? "✓ Verified" : "Generated"}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Matches Display */}
          <div className="lg:col-span-2">
            {!selectedFruit ? (
              <div className="card flex min-h-[400px] items-center justify-center">
                <div className="text-center">
                  <p className="text-4xl">🔍</p>
                  <p className="mt-4 text-lg font-medium">
                    Select a fruit to view its pairings
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    Choose from the list on the left
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Selected Fruit Details */}
                <div className="card">
                  <div className="flex items-start gap-4">
                    <span className="text-5xl">
                      {selectedFruit.type === "apple" ? "🍎" : "🍊"}
                    </span>
                    <div className="flex-1">
                      <h2 className="text-2xl font-bold">{selectedFruit.name || `Unnamed ${selectedFruit.type}`}</h2>
                      <p className="text-sm text-muted">
                        {selectedFruit.verified ? "Verified fruit" : "Generated fruit"} • Created{" "}
                        {new Date(selectedFruit.createdAt).toLocaleDateString()}
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-4 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-800/50">
                        <div>
                          <div className="text-xs text-muted">Type</div>
                          <div className="font-medium capitalize">{selectedFruit.type}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted">ID</div>
                          <div className="font-mono text-xs">{selectedFruit.id}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Matches */}
                <div>
                  <h3 className="mb-4 text-lg font-semibold">
                    Pairings ({matches.length})
                  </h3>
                  {matches.length === 0 ? (
                    <div className="card">
                      <div className="flex min-h-[200px] items-center justify-center">
                        <div className="text-center">
                          <p className="text-4xl">🍐</p>
                          <p className="mt-4 text-lg font-medium text-muted">
                            No pairings yet
                          </p>
                          <p className="mt-2 text-sm text-muted">
                            This fruit hasn't been matched with anyone
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Paginated Matches */}
                      <div className="space-y-6">
                        {matches
                          .slice((currentPage - 1) * matchesPerPage, currentPage * matchesPerPage)
                          .map((match) => {
                            // Always show the selected fruit on the left
                            // If selected fruit is the orange in this match, swap the props
                            const shouldSwap = selectedFruit?.id === match.orange.id;

                            return (
                              <MatchComparisonCard
                                key={match.id}
                                apple={shouldSwap ? match.orange : match.apple}
                                orange={shouldSwap ? match.apple : match.orange}
                                mutualScore={match.mutualScore}
                                appleToOrangeScore={shouldSwap ? match.orangeToAppleScore : match.appleToOrangeScore}
                                orangeToAppleScore={shouldSwap ? match.appleToOrangeScore : match.orangeToAppleScore}
                                appleToOrangeCompleteness={shouldSwap ? match.orangeToAppleCompleteness : match.appleToOrangeCompleteness}
                                orangeToAppleCompleteness={shouldSwap ? match.appleToOrangeCompleteness : match.orangeToAppleCompleteness}
                                combinedCompleteness={match.combinedCompleteness}
                                announcement={match.announcement}
                                createdAt={match.createdAt}
                              />
                            );
                          })}
                      </div>

                      {/* Pagination Controls */}
                      {matches.length > matchesPerPage && (
                        <div className="mt-6 flex items-center justify-center gap-2">
                          <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            ← Previous
                          </button>
                          <span className="text-sm text-muted">
                            Page {currentPage} of {Math.ceil(matches.length / matchesPerPage)}
                          </span>
                          <button
                            onClick={() => setCurrentPage((p) => Math.min(Math.ceil(matches.length / matchesPerPage), p + 1))}
                            disabled={currentPage === Math.ceil(matches.length / matchesPerPage)}
                            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            Next →
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

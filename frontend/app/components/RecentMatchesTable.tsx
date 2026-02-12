"use client";

import { useState } from "react";
import { formatRelativeTime } from "@/lib/utils";
import { MatchDetailsModal } from "./MatchDetailsModal";

interface Match {
  id: string;
  newFruitId: string;
  newFruitType: string;
  matchedFruitId: string;
  matchedFruitType: string;
  mutualScore: number;
  createdAt: string;
}

interface RecentMatchesTableProps {
  matches: Match[];
}

function FruitIcon({ type }: { type: string }) {
  return type === "apple" ? "🍎" : type === "orange" ? "🍊" : "🍐";
}

function FruitCard({ fruitId, type }: { fruitId: string; type: string }) {
  // Extract just the unique part after the colon
  const shortId = fruitId.split(':')[1]?.substring(0, 8) || fruitId.substring(0, 8);

  return (
    <div className="flex items-center gap-2">
      <span className="text-2xl">{FruitIcon({ type })}</span>
      <div className="flex flex-col">
        <span className="text-sm font-medium capitalize">{type}</span>
        <code className="text-xs text-muted font-mono">{shortId}</code>
      </div>
    </div>
  );
}

export function RecentMatchesTable({ matches }: RecentMatchesTableProps) {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  if (matches.length === 0) {
    return (
      <div className="card">
        <div className="px-4 py-8 text-center text-sm text-muted">
          No matches yet. Start a new conversation to create your first match!
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {matches.map((match) => (
          <div
            key={match.id}
            className="card hover:shadow-md transition-shadow duration-200 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500"
            onClick={() => setSelectedMatch(match)}
          >
          <div className="flex items-center justify-between gap-4 p-4">
            {/* Left: New Fruit */}
            <div className="flex-1">
              <FruitCard fruitId={match.newFruitId} type={match.newFruitType} />
            </div>

            {/* Center: Match indicator & score */}
            <div className="flex items-center gap-3">
              <div className="text-2xl">💕</div>
              <div className="flex flex-col items-center">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${
                    match.mutualScore >= 90
                      ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                      : match.mutualScore >= 70
                      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300"
                      : match.mutualScore >= 50
                      ? "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300"
                      : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                  }`}
                >
                  {match.mutualScore}%
                </span>
                <span className="text-xs text-muted mt-1">
                  {formatRelativeTime(match.createdAt)}
                </span>
              </div>
            </div>

            {/* Right: Matched Fruit */}
            <div className="flex-1 flex justify-end">
              <FruitCard fruitId={match.matchedFruitId} type={match.matchedFruitType} />
            </div>
          </div>
        </div>
      ))}
    </div>

    {/* Match Details Modal */}
    {selectedMatch && (
      <MatchDetailsModal
        match={selectedMatch}
        onClose={() => setSelectedMatch(null)}
      />
    )}
    </>
  );
}

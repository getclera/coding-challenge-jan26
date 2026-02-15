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

function ScoreBadge({ score }: { score: number }) {
  const cls = score >= 90
    ? "score-badge score-excellent"
    : score >= 70
    ? "score-badge score-good"
    : score >= 50
    ? "score-badge score-fair"
    : "score-badge score-poor";
  return <span className={cls}>{score}%</span>;
}

function FruitCard({ fruitId, type }: { fruitId: string; type: string }) {
  const shortId = fruitId.split(':')[1]?.substring(0, 8) || fruitId.substring(0, 8);

  return (
    <div className="flex items-center gap-2.5">
      <span className="text-3xl leading-none">{FruitIcon({ type })}</span>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-bold capitalize tracking-wide">{type}</span>
        <code className="text-[10px] text-[var(--color-muted)] font-mono tracking-wider">{shortId}</code>
      </div>
    </div>
  );
}

export function RecentMatchesTable({ matches }: RecentMatchesTableProps) {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  if (matches.length === 0) {
    return (
      <div className="card border-l-[var(--color-muted)]">
        <div className="px-4 py-12 text-center">
          <div className="text-5xl mb-3 opacity-30">🍐</div>
          <p className="text-sm text-[var(--color-muted)] font-medium">
            No matches yet. Start a new conversation to create your first match!
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {matches.map((match, idx) => {
          const accentColor = match.mutualScore >= 90
            ? "var(--color-pear)"
            : match.mutualScore >= 70
            ? "var(--color-primary)"
            : "var(--color-orange)";

          return (
            <div
              key={match.id}
              className="card cursor-pointer transition-all duration-200 hover:shadow-[var(--shadow-md)] hover:border-[var(--color-primary)] group animate-fade-in"
              style={{
                borderLeftColor: accentColor,
                animationDelay: `${idx * 50}ms`
              }}
              onClick={() => setSelectedMatch(match)}
            >
              <div className="flex items-center justify-between gap-6 p-2">
                {/* Left: New Fruit */}
                <div className="flex-1">
                  <FruitCard fruitId={match.newFruitId} type={match.newFruitType} />
                </div>

                {/* Center: Match indicator & details */}
                <div className="flex flex-col items-center gap-2">
                  <div className="text-2xl transition-transform group-hover:scale-125">
                    ❤️
                  </div>
                  <ScoreBadge score={match.mutualScore} />
                </div>

                {/* Right: Matched Fruit */}
                <div className="flex-1 flex justify-end">
                  <FruitCard fruitId={match.matchedFruitId} type={match.matchedFruitType} />
                </div>
              </div>

              {/* Time footer */}
              <div className="mt-3 pt-2 border-t border-[var(--color-border)] flex items-center justify-center">
                <span className="text-[10px] uppercase tracking-widest font-bold text-[var(--color-muted)]">
                  {formatRelativeTime(match.createdAt)}
                </span>
              </div>
            </div>
          );
        })}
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

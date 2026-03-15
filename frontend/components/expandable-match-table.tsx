"use client";

import { useState } from "react";
import { MatchComparisonCard } from "./match-comparison-card";
import type { Match } from "@/types/fruit";

interface ExpandableMatchTableProps {
  matches: Match[];
  loading?: boolean;
}

function getDecisionColor(action: string | undefined): string {
  switch (action) {
    case "STRONG_RECOMMEND":
      return "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900";
    case "RECOMMEND":
      return "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-900";
    case "CAUTIOUS_RECOMMEND":
      return "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-900";
    case "MODERATE_MATCH":
      return "bg-purple-50 border-purple-200 dark:bg-purple-950/20 dark:border-purple-900";
    case "TENTATIVE":
      return "bg-orange-50 border-orange-200 dark:bg-orange-950/20 dark:border-orange-900";
    case "REQUEST_DATA":
      return "bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-900";
    case "SOFT_REJECT":
    case "HOLD":
    case "REJECT":
      return "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900";
    default:
      return "bg-zinc-50 border-zinc-200 dark:bg-zinc-800/50 dark:border-zinc-700";
  }
}

function getScoreColor(score: number): string {
  if (score >= 70) return "text-green-600 dark:text-green-400";
  if (score >= 40) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

export function ExpandableMatchTable({ matches, loading }: ExpandableMatchTableProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRow = (matchId: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(matchId)) {
        next.delete(matchId);
      } else {
        next.add(matchId);
      }
      return next;
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="animate-pulse rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-800">
            <div className="h-6 w-3/4 rounded bg-zinc-200 dark:bg-zinc-700" />
            <div className="mt-4 h-4 w-1/2 rounded bg-zinc-200 dark:bg-zinc-700" />
          </div>
        ))}
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="card flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <p className="text-4xl">🍐</p>
          <p className="mt-4 text-lg font-medium">No matches found</p>
          <p className="mt-2 text-sm text-muted">
            Try generating new fruits or adjusting your filters
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {matches.map((match, index) => {
        const isExpanded = expandedRows.has(match.id);
        const decisionAction = (match as any).decision?.action || "UNKNOWN";
        const decisionIcon = (match as any).decision?.icon || "⭐";
        const decisionStars = (match as any).decision?.stars || 0;

        // Get decision display info
        const getDecisionBadge = (action: string) => {
          const badges: Record<string, { icon: string; bg: string; text: string }> = {
            STRONG_RECOMMEND: { icon: "⭐⭐⭐⭐⭐", bg: "bg-green-500", text: "text-white" },
            RECOMMEND: { icon: "⭐⭐⭐⭐", bg: "bg-blue-500", text: "text-white" },
            CAUTIOUS_RECOMMEND: { icon: "⭐⭐⭐", bg: "bg-yellow-500", text: "text-white" },
            MODERATE_MATCH: { icon: "⭐⭐⭐", bg: "bg-purple-500", text: "text-white" },
            TENTATIVE: { icon: "⭐⭐", bg: "bg-orange-500", text: "text-white" },
            SOFT_REJECT: { icon: "⭐", bg: "bg-red-400", text: "text-white" },
            HOLD: { icon: "⏸️", bg: "bg-zinc-500", text: "text-white" },
            REJECT: { icon: "⛔", bg: "bg-red-600", text: "text-white" },
            UNKNOWN: { icon: "❓", bg: "bg-zinc-400", text: "text-white" },
          };
          return badges[action] || badges.UNKNOWN;
        };

        const badge = getDecisionBadge(decisionAction);
        const needsData = (match as any).decision?.dataRequest?.needed || false;

        return (
          <div
            key={match.id}
            className={`rounded-lg border-2 transition-all ${getDecisionColor(decisionAction)}`}
          >
            {/* Collapsed Row */}
            <button
              onClick={() => toggleRow(match.id)}
              className="w-full p-4 text-left transition-colors hover:bg-white/50 dark:hover:bg-zinc-900/50"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {/* Rank Badge */}
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-bold dark:bg-zinc-700">
                    #{index + 1}
                  </div>

                  {/* Fruit Pairing */}
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍎</span>
                    <span className="font-medium">{match.apple?.name || "Unnamed Apple"}</span>
                    <span className="text-xl">↔️</span>
                    <span className="text-2xl">🍊</span>
                    <span className="font-medium">{match.orange?.name || "Unnamed Orange"}</span>
                  </div>
                </div>

                {/* Decision Badge & Expand Icon */}
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg px-3 py-1.5 ${badge.bg} ${badge.text} text-sm font-medium`}>
                    {badge.icon}
                  </div>
                  {needsData && (
                    <div className="rounded-lg bg-indigo-500 px-2 py-1 text-xs font-medium text-white">
                      📋 Needs Data
                    </div>
                  )}
                  <span className="text-2xl transition-transform" style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}>
                    ▼
                  </span>
                </div>
              </div>

              {/* Scores Summary */}
              <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <div className="text-xs text-muted">Mutual Score</div>
                  <div className={`text-lg font-bold ${getScoreColor(match.mutualScore)}`}>
                    {Math.round(match.mutualScore)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted">Apple → Orange</div>
                  <div className={`text-lg font-bold ${getScoreColor(match.appleToOrangeScore)}`}>
                    {Math.round(match.appleToOrangeScore)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted">Orange → Apple</div>
                  <div className={`text-lg font-bold ${getScoreColor(match.orangeToAppleScore)}`}>
                    {Math.round(match.orangeToAppleScore)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted">Data Completeness</div>
                  <div className="text-lg font-bold text-purple-600 dark:text-purple-400">
                    {Math.round(match.combinedCompleteness || 0)}%
                  </div>
                </div>
              </div>

              {/* Timestamp only */}
              <div className="mt-3 text-right text-xs text-muted">
                {new Date(match.createdAt).toLocaleDateString()} at {new Date(match.createdAt).toLocaleTimeString()}
              </div>
            </button>

            {/* Expanded Content */}
            {isExpanded && (
              <div className="border-t-2 border-zinc-200 p-4 dark:border-zinc-700">
                <MatchComparisonCard
                  apple={match.apple}
                  orange={match.orange}
                  mutualScore={match.mutualScore}
                  appleToOrangeScore={match.appleToOrangeScore}
                  orangeToAppleScore={match.orangeToAppleScore}
                  appleToOrangeCompleteness={match.appleToOrangeCompleteness}
                  orangeToAppleCompleteness={match.orangeToAppleCompleteness}
                  combinedCompleteness={match.combinedCompleteness}
                  announcement={match.announcement}
                  createdAt={match.createdAt}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

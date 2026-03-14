"use client";

import type { MatchDecision, MatchScore } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";

interface MatchCardProps {
  appleId: string;
  orangeId: string;
  appleName?: string;
  orangeName?: string;
  score: MatchScore;
  decision: MatchDecision | null;
  announcement: string | null;
  createdAt?: Date | string;
  introduction?: { attributes: string; preferences: string } | null;
  rank?: number;
  reverse?: boolean;  // If true, show Orange → Apple instead of Apple → Orange
}

export function MatchCard({
  appleId,
  orangeId,
  appleName,
  orangeName,
  score,
  decision,
  announcement,
  createdAt,
  introduction,
  rank,
  reverse = false,
}: MatchCardProps) {
  // Don't show matches that should be hidden
  if (decision && !decision.showToUser) {
    return null;
  }

  const actionColors: Record<string, string> = {
    STRONG_RECOMMEND: "bg-green-100 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-400 dark:border-green-800",
    RECOMMEND: "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-400 dark:border-blue-800",
    CAUTIOUS_RECOMMEND: "bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-400 dark:border-yellow-800",
    MODERATE_MATCH: "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-400 dark:border-purple-800",
    TENTATIVE: "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-400 dark:border-orange-800",
    REQUEST_DATA: "bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-900 dark:text-gray-400 dark:border-gray-700",
  };

  const actionColor = decision ? actionColors[decision.action] || "bg-gray-100" : "bg-gray-100";

  return (
    <div className="card border-2 transition-all hover:shadow-lg">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          {!reverse ? (
            // Apple → Orange (default)
            <>
              <div className="text-center">
                <div className="text-3xl">🍎</div>
                {appleName && (
                  <div className="mt-1 text-xs font-medium text-muted">{appleName}</div>
                )}
              </div>
              <span className="text-2xl text-muted">→</span>
              <div className="text-center">
                <div className="text-3xl">🍊</div>
                {orangeName && (
                  <div className="mt-1 text-xs font-medium text-muted">{orangeName}</div>
                )}
              </div>
            </>
          ) : (
            // Orange → Apple (reversed)
            <>
              <div className="text-center">
                <div className="text-3xl">🍊</div>
                {orangeName && (
                  <div className="mt-1 text-xs font-medium text-muted">{orangeName}</div>
                )}
              </div>
              <span className="text-2xl text-muted">→</span>
              <div className="text-center">
                <div className="text-3xl">🍎</div>
                {appleName && (
                  <div className="mt-1 text-xs font-medium text-muted">{appleName}</div>
                )}
              </div>
            </>
          )}
        </div>
        {createdAt && (
          <span className="text-xs text-muted">
            {formatRelativeTime(createdAt)}
          </span>
        )}
      </div>

      {/* Decision Badge */}
      {decision && (
        <div className="mb-3">
          <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${actionColor}`}>
            <span>{decision.icon}</span>
            <span>{decision.action.replace(/_/g, " ")}</span>
          </div>
        </div>
      )}

      {/* Introduction */}
      {introduction && (
        <div className="mb-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800/50">
          <div className="mb-2 text-xs font-medium text-muted">Introduction</div>
          <div className="space-y-2 text-sm">
            <p>{introduction.attributes}</p>
            <p className="text-muted">{introduction.preferences}</p>
          </div>
        </div>
      )}

      {/* Scores */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
          <div className="text-xs text-muted">Match Score</div>
          <div className="mt-1 text-2xl font-bold">
            {Math.round(score.combined.score)}%
          </div>
        </div>
        <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
          <div className="text-xs text-muted">Completeness</div>
          <div className="mt-1 text-2xl font-bold">
            {Math.round(score.combined.completeness)}%
          </div>
        </div>
      </div>

      {/* Announcement */}
      {announcement && (
        <div className="rounded-lg bg-gradient-to-br from-zinc-50 to-zinc-100 p-4 dark:from-zinc-800/50 dark:to-zinc-900/50">
          <div className="mb-2 text-xs font-medium text-muted">
            Match Announcement
          </div>
          <p className="text-sm leading-relaxed">{announcement}</p>
        </div>
      )}

      {/* Data Request */}
      {decision?.dataRequest?.needed && (
        <div className="mt-4 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-950/20">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400">
            <span>📋</span>
            <span>More Data Needed</span>
          </div>
          <p className="mb-3 text-sm text-blue-600 dark:text-blue-300">
            {decision.dataRequest.promptTemplate}
          </p>
          <button className="btn-primary text-sm">
            {decision.dataRequest.ctaButton}
          </button>
        </div>
      )}

      {/* Directional Scores (Expandable Details) */}
      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-medium text-muted hover:text-zinc-900 dark:hover:text-zinc-100">
          Show detailed scores
        </summary>
        <div className="mt-3 space-y-2 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900/50">
          <div className="flex justify-between text-xs">
            <span className="text-muted">🍎 → 🍊 Score:</span>
            <span className="font-medium">{score.appleToOrange.score.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted">🍎 → 🍊 Completeness:</span>
            <span className="font-medium">{score.appleToOrange.completeness.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted">🍊 → 🍎 Score:</span>
            <span className="font-medium">{score.orangeToApple.score.toFixed(1)}%</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-muted">🍊 → 🍎 Completeness:</span>
            <span className="font-medium">{score.orangeToApple.completeness.toFixed(1)}%</span>
          </div>
        </div>
      </details>

      {/* IDs Footer */}
      <div className="mt-4 flex items-center gap-2 border-t border-zinc-200 pt-3 text-xs text-muted dark:border-zinc-700">
        <span className="font-mono">{appleId.slice(0, 12)}...</span>
        <span>•</span>
        <span className="font-mono">{orangeId.slice(0, 12)}...</span>
      </div>
    </div>
  );
}

"use client";

interface DecisionCount {
  action: string;
  count: number;
  icon: string;
  label: string;
}

interface DecisionMetricsHeaderProps {
  totalMatches: number;
  decisionCounts: Record<string, number>;
  meanCompleteness: number;
}

const DECISION_INFO: Record<string, { icon: string; label: string; color: string }> = {
  STRONG_RECOMMEND: { icon: "⭐⭐⭐⭐⭐", label: "Strong", color: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
  RECOMMEND: { icon: "⭐⭐⭐⭐", label: "Recommend", color: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" },
  CAUTIOUS_RECOMMEND: { icon: "⭐⭐⭐", label: "Cautious", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300" },
  MODERATE_MATCH: { icon: "⭐⭐⭐", label: "Moderate", color: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300" },
  TENTATIVE: { icon: "⭐⭐", label: "Tentative", color: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300" },
  SOFT_REJECT: { icon: "⭐", label: "Soft Reject", color: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  HOLD: { icon: "⏸️", label: "Hold", color: "bg-zinc-100 text-zinc-800 dark:bg-zinc-950 dark:text-zinc-300" },
  REJECT: { icon: "⛔", label: "Reject", color: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
};

export function DecisionMetricsHeader({
  totalMatches,
  decisionCounts,
  meanCompleteness,
}: DecisionMetricsHeaderProps) {
  const decisions: DecisionCount[] = Object.entries(decisionCounts).map(([action, count]) => ({
    action,
    count,
    icon: DECISION_INFO[action]?.icon || "⭐",
    label: DECISION_INFO[action]?.label || action,
  }));

  // Sort by priority (Strong first, Reject last)
  const sortedDecisions = decisions.sort((a, b) => {
    const order = [
      "STRONG_RECOMMEND",
      "RECOMMEND",
      "CAUTIOUS_RECOMMEND",
      "MODERATE_MATCH",
      "TENTATIVE",
      "SOFT_REJECT",
      "HOLD",
      "REJECT",
    ];
    return order.indexOf(a.action) - order.indexOf(b.action);
  });

  return (
    <div className="rounded-xl border-2 border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50 p-6 dark:border-purple-900 dark:from-purple-950 dark:to-pink-950">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            📊 {totalMatches} Total Matches
          </h2>
          <p className="mt-1 text-sm text-muted">
            Decision breakdown across all matchmaking rounds
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">
            {Math.round(meanCompleteness)}%
          </div>
          <div className="text-xs text-muted">Mean Completeness</div>
        </div>
      </div>

      {/* Decision Counts Grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {sortedDecisions.map(({ action, count, icon, label }) => (
          <div
            key={action}
            className={`rounded-lg border-2 p-3 ${DECISION_INFO[action]?.color || "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"}`}
          >
            <div className="flex items-center gap-2">
              <span className="text-xl">{icon}</span>
              <div className="flex-1">
                <div className="text-2xl font-bold">{count}</div>
                <div className="text-xs font-medium uppercase tracking-wide">
                  {label}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-3 gap-4 border-t-2 border-purple-200 pt-4 dark:border-purple-900">
        <div className="text-center">
          <div className="text-sm text-muted">Strong Matches</div>
          <div className="text-xl font-bold text-green-600 dark:text-green-400">
            {(decisionCounts.STRONG_RECOMMEND || 0) + (decisionCounts.RECOMMEND || 0)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm text-muted">Medium Quality</div>
          <div className="text-xl font-bold text-orange-600 dark:text-orange-400">
            {(decisionCounts.CAUTIOUS_RECOMMEND || 0) + (decisionCounts.MODERATE_MATCH || 0) + (decisionCounts.TENTATIVE || 0)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-sm text-muted">Rejected</div>
          <div className="text-xl font-bold text-red-600 dark:text-red-400">
            {(decisionCounts.SOFT_REJECT || 0) + (decisionCounts.HOLD || 0) + (decisionCounts.REJECT || 0)}
          </div>
        </div>
      </div>
    </div>
  );
}

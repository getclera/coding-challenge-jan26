import type { MatchScoreData } from "../loader";
import { BALANCE_THRESHOLDS } from "@/lib/constants";

/**
 * Score Balance Chart
 * 
 * Shows whether matching is fair — comparing apple-to-orange vs orange-to-apple scores.
 */

interface Props {
  matchScores: MatchScoreData[];
}

export function ScoreBalanceChart({ matchScores }: Props) {
  if (matchScores.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No match data yet.</p>
      </div>
    );
  }

  const total = matchScores.length;
  const avgAppleToOrange = Math.round(
    matchScores.reduce((sum, s) => sum + s.apple_to_orange_score, 0) / total
  );
  const avgOrangeToApple = Math.round(
    matchScores.reduce((sum, s) => sum + s.orange_to_apple_score, 0) / total
  );
  const avgMutual = Math.round(
    matchScores.reduce((sum, s) => sum + s.mutual_score, 0) / total
  );

  // Count how often each side is happier
  const appleHappier = matchScores.filter(
    (s) => s.apple_to_orange_score > s.orange_to_apple_score
  ).length;
  const orangeHappier = matchScores.filter(
    (s) => s.orange_to_apple_score > s.apple_to_orange_score
  ).length;
  const equal = matchScores.filter(
    (s) => s.apple_to_orange_score === s.orange_to_apple_score
  ).length;

  const metrics = [
    {
      label: "Avg Apple → Orange",
      sublabel: "How well oranges meet apple preferences",
      value: avgAppleToOrange,
      color: "bg-red-400",
    },
    {
      label: "Avg Orange → Apple",
      sublabel: "How well apples meet orange preferences",
      value: avgOrangeToApple,
      color: "bg-orange-400",
    },
    {
      label: "Avg Mutual",
      sublabel: "Combined average score",
      value: avgMutual,
      color: "bg-purple-400",
    },
  ];

  const imbalance = Math.abs(avgAppleToOrange - avgOrangeToApple);
  const balanceStatus =
    imbalance <= BALANCE_THRESHOLDS.BALANCED
      ? { text: "Well balanced", color: "text-green-600 dark:text-green-400" }
      : imbalance <= BALANCE_THRESHOLDS.SLIGHTLY_IMBALANCED
        ? { text: "Slightly imbalanced", color: "text-yellow-600 dark:text-yellow-400" }
        : { text: "Imbalanced", color: "text-red-600 dark:text-red-400" };

  return (
    <div>
      {/* Balance indicator */}
      <div className="mb-4 flex items-center gap-2">
        <span className={`text-sm font-semibold ${balanceStatus.color}`}>
          {balanceStatus.text}
        </span>
        <span className="text-xs text-muted">
          ({imbalance}% difference)
        </span>
      </div>

      {/* Score bars */}
      <div className="space-y-3 mb-5">
        {metrics.map((metric) => (
          <div key={metric.label}>
            <div className="flex items-center justify-between mb-1">
              <div>
                <span className="text-xs font-medium">{metric.label}</span>
                <span className="text-[10px] text-muted ml-2 hidden sm:inline">
                  {metric.sublabel}
                </span>
              </div>
              <span className="text-sm font-semibold">{metric.value}%</span>
            </div>
            <div className="h-5 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
              <div
                className={`h-full ${metric.color} rounded transition-all duration-500`}
                style={{ width: `${metric.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Who's happier */}
      <div>
        <p className="mb-2 text-xs font-medium text-muted uppercase tracking-wide">
          Who&apos;s happier with their match?
        </p>
        <div className="flex gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span>🍎</span>
            <span className="font-semibold">{appleHappier}</span>
            <span className="text-muted">times</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>🍊</span>
            <span className="font-semibold">{orangeHappier}</span>
            <span className="text-muted">times</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>🤝</span>
            <span className="font-semibold">{equal}</span>
            <span className="text-muted">equal</span>
          </div>
        </div>
      </div>
    </div>
  );
}

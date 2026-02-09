import type { MatchScoreData } from "../loader";
import { CONFIDENCE_THRESHOLDS } from "@/lib/constants";

/**
 * Confidence Distribution Chart
 * 
 * Shows how confident we are in match scores — reflects data quality.
 */

interface Props {
  matchScores: MatchScoreData[];
}

const BUCKETS = [
  { label: "0-25%", min: 0, max: 25, color: "bg-red-400", desc: "Very low" },
  { label: "25-50%", min: 25, max: 50, color: "bg-orange-400", desc: "Low" },
  { label: "50-75%", min: 50, max: 75, color: "bg-yellow-400", desc: "Medium" },
  { label: "75-100%", min: 75, max: 101, color: "bg-green-400", desc: "High" },
];

export function ConfidenceChart({ matchScores }: Props) {
  if (matchScores.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No match data yet.</p>
      </div>
    );
  }

  const total = matchScores.length;
  const avgConfidence = Math.round(
    matchScores.reduce((sum, s) => sum + s.confidence, 0) / total
  );

  const bucketCounts = BUCKETS.map((bucket) => ({
    ...bucket,
    count: matchScores.filter(
      (s) => s.confidence >= bucket.min && s.confidence < bucket.max
    ).length,
  }));

  const maxCount = Math.max(...bucketCounts.map((b) => b.count), 1);

  return (
    <div>
      {/* Summary */}
      <div className="mb-4 flex gap-6 text-sm">
        <div>
          <span className="text-muted">Avg confidence: </span>
          <span className={`font-semibold ${
            avgConfidence >= CONFIDENCE_THRESHOLDS.HIGH
              ? "text-green-600 dark:text-green-400"
              : avgConfidence >= CONFIDENCE_THRESHOLDS.MEDIUM
                ? "text-yellow-600 dark:text-yellow-400"
                : "text-red-600 dark:text-red-400"
          }`}>
            {avgConfidence}%
          </span>
        </div>
      </div>

      {/* Histogram */}
      <div className="space-y-2 mb-4">
        {bucketCounts.map((bucket) => (
          <div key={bucket.label} className="flex items-center gap-3">
            <span className="w-16 text-right text-xs text-muted shrink-0">
              {bucket.label}
            </span>
            <div className="flex-1 h-6 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
              <div
                className={`h-full ${bucket.color} rounded transition-all duration-500`}
                style={{
                  width: `${(bucket.count / maxCount) * 100}%`,
                }}
              />
            </div>
            <span className="w-8 text-xs font-medium tabular-nums">
              {bucket.count}
            </span>
          </div>
        ))}
      </div>

      {/* Explanation */}
      <p className="text-xs text-muted">
        Confidence reflects how many preference criteria could actually be evaluated.
        Low confidence means many attributes were unknown (null).
      </p>
    </div>
  );
}

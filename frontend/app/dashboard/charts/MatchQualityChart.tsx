import type { MatchScoreData } from "../loader";

/**
 * Match Quality Distribution Chart
 * 
 * Shows a histogram of mutual match scores bucketed into ranges.
 */

interface Props {
  matchScores: MatchScoreData[];
}

const BUCKETS = [
  { label: "70-75%", min: 70, max: 75, color: "bg-yellow-500" },
  { label: "75-80%", min: 75, max: 80, color: "bg-yellow-400" },
  { label: "80-85%", min: 80, max: 85, color: "bg-lime-400" },
  { label: "85-90%", min: 85, max: 90, color: "bg-green-400" },
  { label: "90-95%", min: 90, max: 95, color: "bg-green-500" },
  { label: "95-100%", min: 95, max: 101, color: "bg-emerald-500" },
];

export function MatchQualityChart({ matchScores }: Props) {
  // Bucket the scores
  const bucketCounts = BUCKETS.map((bucket) => ({
    ...bucket,
    count: matchScores.filter(
      (s) => s.mutual_score >= bucket.min && s.mutual_score < bucket.max
    ).length,
  }));

  const maxCount = Math.max(...bucketCounts.map((b) => b.count), 1);
  const totalMatches = matchScores.length;
  const avgScore =
    totalMatches > 0
      ? Math.round(
          matchScores.reduce((sum, s) => sum + s.mutual_score, 0) / totalMatches
        )
      : 0;

  if (totalMatches === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-muted">
        <p className="text-sm">No match data yet. Start some conversations!</p>
      </div>
    );
  }

  return (
    <div>
      {/* Summary stats */}
      <div className="mb-4 flex gap-6 text-sm">
        <div>
          <span className="text-muted">Total matches: </span>
          <span className="font-semibold">{totalMatches}</span>
        </div>
        <div>
          <span className="text-muted">Avg score: </span>
          <span className="font-semibold">{avgScore}%</span>
        </div>
      </div>

      {/* Histogram */}
      <div className="space-y-2">
        {bucketCounts.map((bucket) => (
          <div key={bucket.label} className="flex items-center gap-3">
            <span className="w-16 text-right text-xs text-muted shrink-0">
              {bucket.label}
            </span>
            <div className="flex-1 h-6 bg-zinc-100 dark:bg-zinc-800 rounded overflow-hidden">
              <div
                className={`h-full ${bucket.color} rounded transition-all duration-500`}
                style={{
                  width: `${maxCount > 0 ? (bucket.count / maxCount) * 100 : 0}%`,
                }}
              />
            </div>
            <span className="w-8 text-xs font-medium tabular-nums">
              {bucket.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import type { MatchDecision } from "@/lib/api";

interface MetricsData {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  verifiedFruits: number;
  generatedFruits: number;
  decisionDistribution?: Record<string, number>;
  averageScore?: number;
  averageCompleteness?: number;
}

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: string;
  description: string;
  trend?: {
    value: number;
    label: string;
  };
}

function MetricCard({ title, value, icon, description, trend }: MetricCardProps) {
  return (
    <div className="metric-card group transition-all hover:scale-105">
      <div className="flex items-center justify-between">
        <span className="text-3xl transition-transform group-hover:scale-110">{icon}</span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {title}
        </span>
      </div>
      <div className="mt-4">
        <p className="text-4xl font-bold">{value}</p>
        <p className="mt-2 text-sm text-muted">{description}</p>
        {trend && (
          <div className="mt-2 flex items-center gap-1 text-xs">
            <span className={trend.value > 0 ? "text-green-600" : "text-red-600"}>
              {trend.value > 0 ? "↑" : "↓"} {Math.abs(trend.value)}%
            </span>
            <span className="text-muted">{trend.label}</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface DecisionDistributionProps {
  distribution: Record<string, number>;
}

function DecisionDistribution({ distribution }: DecisionDistributionProps) {
  const total = Object.values(distribution).reduce((sum, count) => sum + count, 0);

  const decisionInfo: Record<string, { icon: string; color: string; label: string }> = {
    STRONG_RECOMMEND: {
      icon: "⭐",
      color: "bg-green-500",
      label: "Strong Recommend",
    },
    RECOMMEND: {
      icon: "⭐",
      color: "bg-blue-500",
      label: "Recommend",
    },
    CAUTIOUS_RECOMMEND: {
      icon: "⭐",
      color: "bg-yellow-500",
      label: "Cautious",
    },
    MODERATE_MATCH: {
      icon: "⭐",
      color: "bg-purple-500",
      label: "Moderate",
    },
    TENTATIVE: {
      icon: "⭐",
      color: "bg-orange-500",
      label: "Tentative",
    },
    REQUEST_DATA: {
      icon: "📋",
      color: "bg-gray-500",
      label: "Need Data",
    },
    SOFT_REJECT: {
      icon: "👎",
      color: "bg-red-500",
      label: "Soft Reject",
    },
    HOLD: {
      icon: "⏸️",
      color: "bg-gray-400",
      label: "Hold",
    },
  };

  return (
    <div className="card">
      <h3 className="mb-4 text-lg font-semibold">Decision Matrix Distribution</h3>
      <div className="space-y-3">
        {Object.entries(distribution)
          .sort((a, b) => b[1] - a[1])
          .map(([decision, count]) => {
            const info = decisionInfo[decision] || {
              icon: "•",
              color: "bg-gray-500",
              label: decision,
            };
            const percentage = total > 0 ? (count / total) * 100 : 0;

            return (
              <div key={decision}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span>{info.icon}</span>
                    <span className="font-medium">{info.label}</span>
                  </div>
                  <span className="text-muted">
                    {count} ({percentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                  <div
                    className={`h-full transition-all ${info.color}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

interface QualityDistributionProps {
  scores: number[];
  completeness: number[];
}

function QualityDistribution({ scores, completeness }: QualityDistributionProps) {
  const scoreBuckets = [0, 0, 0, 0, 0]; // 0-20, 20-40, 40-60, 60-80, 80-100
  const completenessBuckets = [0, 0, 0, 0, 0];

  scores.forEach((score) => {
    const bucket = Math.min(Math.floor(score / 20), 4);
    scoreBuckets[bucket]++;
  });

  completeness.forEach((comp) => {
    const bucket = Math.min(Math.floor(comp / 20), 4);
    completenessBuckets[bucket]++;
  });

  const maxScore = Math.max(...scoreBuckets);
  const maxCompleteness = Math.max(...completenessBuckets);

  const labels = ["0-20%", "20-40%", "40-60%", "60-80%", "80-100%"];

  return (
    <div className="card">
      <h3 className="mb-4 text-lg font-semibold">Match Quality Distribution</h3>

      <div className="mb-6">
        <h4 className="mb-3 text-sm font-medium text-muted">Match Scores</h4>
        <div className="flex items-end justify-between gap-2" style={{ height: "120px" }}>
          {scoreBuckets.map((count, i) => {
            const height = maxScore > 0 ? (count / maxScore) * 100 : 0;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div className="relative w-full">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-blue-500 to-blue-400 transition-all"
                    style={{ height: `${height}%`, minHeight: count > 0 ? "4px" : "0" }}
                  />
                  <div className="absolute inset-x-0 -top-6 text-center text-xs font-medium">
                    {count}
                  </div>
                </div>
                <div className="text-xs text-muted">{labels[i]}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h4 className="mb-3 text-sm font-medium text-muted">Data Completeness</h4>
        <div className="flex items-end justify-between gap-2" style={{ height: "120px" }}>
          {completenessBuckets.map((count, i) => {
            const height = maxCompleteness > 0 ? (count / maxCompleteness) * 100 : 0;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div className="relative w-full">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-green-500 to-green-400 transition-all"
                    style={{ height: `${height}%`, minHeight: count > 0 ? "4px" : "0" }}
                  />
                  <div className="absolute inset-x-0 -top-6 text-center text-xs font-medium">
                    {count}
                  </div>
                </div>
                <div className="text-xs text-muted">{labels[i]}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface MetricsDashboardProps {
  data: MetricsData;
}

export function MetricsDashboard({ data }: MetricsDashboardProps) {
  return (
    <div className="space-y-6">
      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title="Total Fruits"
          value={data.totalApples + data.totalOranges}
          icon="🍎🍊"
          description={`${data.totalApples} apples, ${data.totalOranges} oranges`}
        />
        <MetricCard
          title="Matches Created"
          value={data.totalMatches}
          icon="🍐"
          description="Perfect pear-ings made"
        />
        <MetricCard
          title="Verified Seed Data"
          value={data.verifiedFruits}
          icon="✅"
          description="High-quality baseline fruits"
        />
      </div>

      {/* Charts Row */}
      {data.decisionDistribution && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <DecisionDistribution distribution={data.decisionDistribution} />
          {data.averageScore !== undefined && data.averageCompleteness !== undefined && (
            <div className="card">
              <h3 className="mb-4 text-lg font-semibold">Average Metrics</h3>
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-muted">
                      Average Match Score
                    </span>
                    <span className="text-2xl font-bold">
                      {data.averageScore.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all"
                      style={{ width: `${data.averageScore}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-muted">
                      Average Completeness
                    </span>
                    <span className="text-2xl font-bold">
                      {data.averageCompleteness.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                    <div
                      className="h-full bg-gradient-to-r from-green-500 to-green-600 transition-all"
                      style={{ width: `${data.averageCompleteness}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

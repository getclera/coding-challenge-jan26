"use client";

import { useMatchmakingStore } from "../../lib/store";
import type { DashboardMetrics } from "../../lib/api";

interface ClientMetricsSectionProps {
  initialData: DashboardMetrics;
}

function balanceLabel(a2o: number, o2a: number): string {
  if (a2o === 0 && o2a === 0) return "N/A";
  const ratio = Math.min(a2o, o2a) / Math.max(a2o, o2a);
  if (ratio >= 0.9) return "Balanced";
  if (ratio >= 0.7) return "Slight skew";
  return "Imbalanced";
}

const accentColor: Record<string, string> = {
  apple: "border-l-red-500",
  orange: "border-l-orange-500",
  pear: "border-l-lime-500",
  primary: "border-l-blue-500",
};

function MetricCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub: string;
  accent: "apple" | "orange" | "pear" | "primary";
}) {
  return (
    <div className={`metric-card border-l-4 ${accentColor[accent]}`}>
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-2 font-mono text-3xl font-bold tabular-nums tracking-tight overflow-visible">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </div>
  );
}

export function ClientMetricsSection({ initialData }: ClientMetricsSectionProps) {
  const metrics = useMatchmakingStore((s) => s.metrics);
  const data = metrics ?? initialData;

  const qualityPct = Math.round(data.avgMutualScore * 100);

  return (
    <section className="mb-8">
      <h2 className="mb-4 text-lg font-semibold">System Performance</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Match Quality"
          value={`${qualityPct}%`}
          sub="Avg mutual compatibility"
          accent={qualityPct >= 70 ? "pear" : qualityPct >= 50 ? "orange" : "apple"}
        />
        <MetricCard
          label="Coverage"
          value={`${data.matchCoverage}%`}
          sub="Fruits with at least 1 match"
          accent="pear"
        />
        <MetricCard
          label="Bilateral Balance"
          value={balanceLabel(data.avgAppleToOrange, data.avgOrangeToApple)}
          sub={`A→O ${Math.round(data.avgAppleToOrange * 100)}% / O→A ${Math.round(data.avgOrangeToApple * 100)}%`}
          accent="primary"
        />
        <MetricCard
          label="Total Matches"
          value={data.totalMatches}
          sub={`${data.totalApples} apples · ${data.totalOranges} oranges`}
          accent="primary"
        />
      </div>
    </section>
  );
}

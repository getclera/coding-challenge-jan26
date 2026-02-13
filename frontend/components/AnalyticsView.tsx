"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  Cell,
} from "recharts";
import { fetchAnalytics } from "@/lib/api";

interface AnalyticsData {
  avgMutualScore: number;
  distribution: { label: string; count: number }[];
  scatterData: {
    seekerToCandidate: number;
    candidateToSeeker: number;
    mutualScore: number;
  }[];
  criterionFulfillment: {
    criterion: string;
    specified: number;
    fulfilled: number;
    rate: number | null;
  }[];
  poolSizes: { apples: number; oranges: number; matches: number };
}

const CRITERION_LABELS: Record<string, string> = {
  size: "Size",
  weight: "Weight",
  hasStem: "Has Stem",
  hasLeaf: "Has Leaf",
  hasWorm: "Has Worm",
  shineFactor: "Shine",
  hasChemicals: "Chemicals",
};

function scoreColor(score: number): string {
  if (score >= 0.8) return "var(--color-pear)";
  if (score >= 0.5) return "var(--color-orange)";
  return "var(--color-apple)";
}

const tooltipContentStyle = {
  background: "var(--color-card)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-md)",
  fontSize: 12,
  color: "var(--color-foreground)",
};

const tooltipLabelStyle = { color: "var(--color-foreground)" };
const tooltipItemStyle = { color: "var(--color-muted)" };

interface ClusteredPoint {
  seekerToCandidate: number;
  candidateToSeeker: number;
  mutualScore: number;
  count: number;
}

function clusterPoints(
  data: AnalyticsData["scatterData"],
  threshold = 0.04
): ClusteredPoint[] {
  const used = new Set<number>();
  const clusters: ClusteredPoint[] = [];

  for (let i = 0; i < data.length; i++) {
    if (used.has(i)) continue;
    const group = [data[i]];
    used.add(i);

    for (let j = i + 1; j < data.length; j++) {
      if (used.has(j)) continue;
      const dx = data[i].seekerToCandidate - data[j].seekerToCandidate;
      const dy = data[i].candidateToSeeker - data[j].candidateToSeeker;
      if (Math.sqrt(dx * dx + dy * dy) < threshold) {
        group.push(data[j]);
        used.add(j);
      }
    }

    clusters.push({
      seekerToCandidate:
        group.reduce((s, p) => s + p.seekerToCandidate, 0) / group.length,
      candidateToSeeker:
        group.reduce((s, p) => s + p.candidateToSeeker, 0) / group.length,
      mutualScore:
        group.reduce((s, p) => s + p.mutualScore, 0) / group.length,
      count: group.length,
    });
  }

  return clusters;
}

export default function AnalyticsView() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchAnalytics()
      .then((d) => setData(d as AnalyticsData))
      .catch(() => setError("Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-muted animate-pulse">Loading analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-muted">{error || "No data"}</p>
      </div>
    );
  }

  const fulfillmentData = data.criterionFulfillment
    .filter((c) => c.specified > 0)
    .map((c) => ({
      name: CRITERION_LABELS[c.criterion] || c.criterion,
      rate: Math.round((c.rate ?? 0) * 100),
      specified: c.specified,
      fulfilled: c.fulfilled,
    }));

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="metric-card text-center">
          <p className="text-xs uppercase tracking-wide text-muted mb-2">
            Avg Mutual Score
          </p>
          <p
            className="text-4xl font-bold"
            style={{ color: scoreColor(data.avgMutualScore) }}
          >
            {(data.avgMutualScore * 100).toFixed(1)}%
          </p>
        </div>
        <div className="metric-card text-center">
          <p className="text-xs uppercase tracking-wide text-muted mb-2">
            Pool Sizes
          </p>
          <div className="flex justify-center gap-6 text-2xl font-bold">
            <span>
              {"\uD83C\uDF4E"} {data.poolSizes.apples}
            </span>
            <span>
              {"\uD83C\uDF4A"} {data.poolSizes.oranges}
            </span>
          </div>
        </div>
        <div className="metric-card text-center">
          <p className="text-xs uppercase tracking-wide text-muted mb-2">
            Total Matches
          </p>
          <p className="text-4xl font-bold">{data.poolSizes.matches}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-medium mb-4">Match Score Distribution</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                interval={0}
                angle={-30}
                textAnchor="end"
                height={50}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                allowDecimals={false}
              />
              <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
              <Bar dataKey="count" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-medium mb-4">
            Bidirectional Satisfaction
          </h3>
          {(() => {
            const clustered = clusterPoints(data.scatterData);
            return (
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart margin={{ top: 15, right: 25, bottom: 20, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis
                    type="number"
                    dataKey="seekerToCandidate"
                    name="Seeker→Candidate"
                    domain={[0, 1.05]}
                    tickCount={6}
                    tickFormatter={(v) => v <= 1 ? `${(v * 100).toFixed(0)}%` : ""}
                    tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                    label={{
                      value: "Seeker \u2192 Candidate",
                      position: "insideBottom",
                      offset: -10,
                      style: { fontSize: 11, fill: "var(--color-muted)" },
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="candidateToSeeker"
                    name="Candidate→Seeker"
                    domain={[0, 1.05]}
                    tickCount={6}
                    tickFormatter={(v) => v <= 1 ? `${(v * 100).toFixed(0)}%` : ""}
                    tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                    label={{
                      value: "Candidate \u2192 Seeker",
                      angle: -90,
                      position: "insideLeft",
                      offset: 0,
                      style: { fontSize: 11, fill: "var(--color-muted)" },
                    }}
                  />
                  <ZAxis type="number" dataKey="count" range={[60, 400]} />
                  <Tooltip
                    contentStyle={tooltipContentStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                    formatter={(value, name) => {
                      if (name === "count") return [value, "Points"];
                      return [`${(Number(value) * 100).toFixed(1)}%`, name];
                    }}
                  />
                  <Scatter data={clustered}>
                    {clustered.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={scoreColor(entry.mutualScore)}
                        fillOpacity={0.45}
                        stroke={scoreColor(entry.mutualScore)}
                        strokeOpacity={0.8}
                        strokeWidth={1.5}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            );
          })()}
        </div>

        <div className="card">
          <h3 className="font-medium mb-4">
            Preference Fulfillment
          </h3>
          {fulfillmentData.length === 0 ? (
            <p className="text-sm text-muted text-center py-8">
              No preference data available yet
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={fulfillmentData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                  tickFormatter={(v) => `${v}%`}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={80}
                  tick={{ fontSize: 12, fill: "var(--color-muted)" }}
                />
                <Tooltip
                  contentStyle={tooltipContentStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                  formatter={(value, _name, props) => {
                    const p = props?.payload as { specified?: number; fulfilled?: number } | undefined;
                    return [`${value}% (${p?.fulfilled ?? 0}/${p?.specified ?? 0})`, "Fulfillment"];
                  }}
                />
                <Bar dataKey="rate" radius={[0, 4, 4, 0]}>
                  {fulfillmentData.map((entry, i) => (
                    <Cell key={i} fill={scoreColor(entry.rate / 100)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

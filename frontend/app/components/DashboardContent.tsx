"use client";

import { useEffect, useState } from "react";
import { RecentMatchesTable } from "./RecentMatchesTable";
import { MatchDetailsModal } from "./MatchDetailsModal";
import type { DashboardData } from "../dashboard/loader";

interface DashboardContentProps {
  initialData: DashboardData;
}

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: string;
  description: string;
  accentColor: string;
}

function MetricCard({ title, value, icon, description, accentColor }: MetricCardProps) {
  return (
    <div
      className="metric-card animate-fade-in"
      style={{ borderLeftColor: accentColor }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-bold uppercase tracking-widest text-[var(--color-muted)]">
          {title}
        </span>
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-4xl font-extrabold tracking-tight leading-none mt-2" style={{ color: accentColor }}>
        {value}
      </p>
      <p className="mt-2 text-xs text-[var(--color-muted)] tracking-wide">{description}</p>
    </div>
  );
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

export function DashboardContent({ initialData }: DashboardContentProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<any | null>(null);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        setIsLoading(true);
        const response = await fetch("http://127.0.0.1:54321/functions/v1/analytics");
        const analyticsData = await response.json();

        setData({
          metrics: {
            totalApples: analyticsData.totalApples || 0,
            totalOranges: analyticsData.totalOranges || 0,
            totalMatches: analyticsData.totalMatches || 0,
            successRate: analyticsData.avgMatchScore || 0,
          },
          recentMatches: analyticsData.recentMatches || [],
        });
      } catch (error) {
        console.error("Error fetching analytics:", error);
      } finally {
        setIsLoading(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const distributionData = [
    {
      label: "90-100%",
      count: data.recentMatches?.filter((m: any) => m.mutualScore >= 90).length || 0,
      color: "#059669",
      bg: "rgba(5, 150, 105, 0.12)",
    },
    {
      label: "70-89%",
      count: data.recentMatches?.filter((m: any) => m.mutualScore >= 70 && m.mutualScore < 90).length || 0,
      color: "#ca8a04",
      bg: "rgba(202, 138, 4, 0.12)",
    },
    {
      label: "50-69%",
      count: data.recentMatches?.filter((m: any) => m.mutualScore >= 50 && m.mutualScore < 70).length || 0,
      color: "#ea580c",
      bg: "rgba(234, 88, 12, 0.12)",
    },
    {
      label: "< 50%",
      count: data.recentMatches?.filter((m: any) => m.mutualScore < 50).length || 0,
      color: "#dc2626",
      bg: "rgba(220, 38, 38, 0.12)",
    },
  ];

  const totalForDist = Math.max(data.recentMatches?.length || 1, 1);

  return (
    <>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Apples"
          value={data.metrics.totalApples}
          icon="🍎"
          description="Apples in the system"
          accentColor="var(--color-apple)"
        />
        <MetricCard
          title="Oranges"
          value={data.metrics.totalOranges}
          icon="🍊"
          description="Oranges in the system"
          accentColor="var(--color-orange)"
        />
        <MetricCard
          title="Matches"
          value={data.metrics.totalMatches}
          icon="🍐"
          description="Successful matches"
          accentColor="var(--color-pear)"
        />
        <MetricCard
          title="Avg Score"
          value={`${data.metrics.successRate}%`}
          icon="📊"
          description="Average compatibility"
          accentColor="var(--color-primary)"
        />
      </div>

      {/* Recent Matches */}
      <div className="mt-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-1.5 h-5 rounded-full bg-[var(--color-apple)]" />
          <h3 className="text-lg font-bold tracking-tight">Recent Matches</h3>
        </div>
        <RecentMatchesTable matches={data.recentMatches || []} />
      </div>

      {/* Analytics Section */}
      <div className="mt-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-1.5 h-5 rounded-full bg-[var(--color-orange)]" />
          <h3 className="text-lg font-bold tracking-tight">Match Quality Insights</h3>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Distribution */}
          <div className="card" style={{ borderLeftColor: "var(--color-orange)" }}>
            <h4 className="font-bold text-sm uppercase tracking-widest text-[var(--color-muted)] mb-5">Compatibility Distribution</h4>
            <div className="space-y-4">
              {distributionData.map((d) => (
                <div key={d.label} className="flex items-center gap-3">
                  <div className="w-16 text-xs font-mono font-bold" style={{ color: d.color }}>{d.label}</div>
                  <div className="flex-1 rounded-[var(--radius-sm)] h-7 overflow-hidden" style={{ background: d.bg }}>
                    <div
                      className="h-full flex items-center justify-end pr-2.5 text-xs font-extrabold text-white rounded-[var(--radius-sm)] transition-all duration-500"
                      style={{
                        width: `${Math.max((d.count / totalForDist) * 100, d.count > 0 ? 12 : 0)}%`,
                        background: d.color,
                      }}
                    >
                      {d.count > 0 && d.count}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-[var(--color-muted)] font-mono tracking-wide">
              {data.recentMatches?.length || 0} recent matches analyzed
            </p>
          </div>

          {/* Top Matches */}
          <div className="card" style={{ borderLeftColor: "var(--color-pear)" }}>
            <h4 className="font-bold text-sm uppercase tracking-widest text-[var(--color-muted)] mb-5">Top Matches</h4>
            <div className="space-y-2.5">
              {data.recentMatches?.sort((a: any, b: any) => b.mutualScore - a.mutualScore).slice(0, 5).map((match: any, idx: number) => {
                const newEmoji = match.newFruitType === 'apple' ? '\u{1F34E}' : match.newFruitType === 'orange' ? '\u{1F34A}' : '\u{1F350}';
                const matchedEmoji = match.matchedFruitType === 'apple' ? '\u{1F34E}' : match.matchedFruitType === 'orange' ? '\u{1F34A}' : '\u{1F350}';
                const shortNewId = match.newFruitId.split(':')[1]?.substring(0, 6) || match.newFruitId.substring(0, 6);
                const shortMatchedId = match.matchedFruitId.split(':')[1]?.substring(0, 6) || match.matchedFruitId.substring(0, 6);

                return (
                  <div
                    key={match.id}
                    className="flex items-center justify-between p-3 rounded-[var(--radius-md)] border border-[var(--color-border)] cursor-pointer transition-all duration-200 hover:shadow-[var(--shadow-md)] hover:border-[var(--color-primary)] group"
                    style={{ background: "var(--color-card)" }}
                    onClick={() => setSelectedMatch(match)}
                  >
                    {/* Rank */}
                    <div className="flex items-center justify-center w-7 h-7 rounded-full font-mono text-xs font-extrabold"
                      style={{
                        background: idx === 0 ? "var(--color-primary)" : "var(--color-border)",
                        color: idx === 0 ? "#fffdf8" : "var(--color-muted)",
                      }}
                    >
                      {idx + 1}
                    </div>

                    {/* Match Info */}
                    <div className="flex items-center gap-2 flex-1 ml-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xl">{newEmoji}</span>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold capitalize">{match.newFruitType}</span>
                          <code className="text-[10px] text-[var(--color-muted)] font-mono">{shortNewId}</code>
                        </div>
                      </div>

                      <span className="text-sm mx-1 text-[var(--color-muted)] group-hover:text-[var(--color-apple)] transition-colors">&hearts;</span>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xl">{matchedEmoji}</span>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold capitalize">{match.matchedFruitType}</span>
                          <code className="text-[10px] text-[var(--color-muted)] font-mono">{shortMatchedId}</code>
                        </div>
                      </div>
                    </div>

                    {/* Score */}
                    <ScoreBadge score={match.mutualScore} />
                  </div>
                );
              }) || <p className="text-sm text-[var(--color-muted)]">No matches yet</p>}
            </div>
          </div>
        </div>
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

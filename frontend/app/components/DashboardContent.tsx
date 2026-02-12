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
}

function MetricCard({ title, value, icon, description }: MetricCardProps) {
  return (
    <div className="metric-card">
      <div className="flex items-center justify-between">
        <span className="text-2xl">{icon}</span>
        <span className="text-xs uppercase tracking-wide text-muted">
          {title}
        </span>
      </div>
      <div className="mt-4">
        <p className="text-3xl font-bold">{value}</p>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}

export function DashboardContent({ initialData }: DashboardContentProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<any | null>(null);

  useEffect(() => {
    // Fetch data every 1 second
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
    }, 1000); // Poll every 1 second

    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Apples"
          value={data.metrics.totalApples}
          icon="🍎"
          description="Apples in the system"
        />
        <MetricCard
          title="Total Oranges"
          value={data.metrics.totalOranges}
          icon="🍊"
          description="Oranges in the system"
        />
        <MetricCard
          title="Total Matches"
          value={data.metrics.totalMatches}
          icon="🍐"
          description="Successful matches"
        />
        <MetricCard
          title="Avg Match Score"
          value={`${data.metrics.successRate}%`}
          icon="📊"
          description="Average compatibility"
        />
      </div>

      <div className="mt-8">
        <h3 className="mb-4 text-lg font-semibold">Recent Matches</h3>
        <RecentMatchesTable matches={data.recentMatches || []} />
      </div>

      {/* Analytics Section */}
      <div className="mt-8">
        <h3 className="mb-4 text-lg font-semibold">Match Quality Insights</h3>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card">
            <h4 className="mb-4 font-semibold">Compatibility Distribution</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-32 text-sm text-muted">90-100%</div>
                <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
                  <div className="bg-green-500 h-full flex items-center justify-end pr-2 text-xs text-white font-semibold" style={{width: `${(data.recentMatches?.filter((m: any) => m.mutualScore >= 90).length || 0) / Math.max(data.recentMatches?.length || 1, 1) * 100}%`}}>
                    {data.recentMatches?.filter((m: any) => m.mutualScore >= 90).length || 0}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-32 text-sm text-muted">70-89%</div>
                <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
                  <div className="bg-yellow-500 h-full flex items-center justify-end pr-2 text-xs text-white font-semibold" style={{width: `${(data.recentMatches?.filter((m: any) => m.mutualScore >= 70 && m.mutualScore < 90).length || 0) / Math.max(data.recentMatches?.length || 1, 1) * 100}%`}}>
                    {data.recentMatches?.filter((m: any) => m.mutualScore >= 70 && m.mutualScore < 90).length || 0}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-32 text-sm text-muted">50-69%</div>
                <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
                  <div className="bg-orange-500 h-full flex items-center justify-end pr-2 text-xs text-white font-semibold" style={{width: `${(data.recentMatches?.filter((m: any) => m.mutualScore >= 50 && m.mutualScore < 70).length || 0) / Math.max(data.recentMatches?.length || 1, 1) * 100}%`}}>
                    {data.recentMatches?.filter((m: any) => m.mutualScore >= 50 && m.mutualScore < 70).length || 0}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-32 text-sm text-muted">Below 50%</div>
                <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
                  <div className="bg-red-500 h-full flex items-center justify-end pr-2 text-xs text-white font-semibold" style={{width: `${(data.recentMatches?.filter((m: any) => m.mutualScore < 50).length || 0) / Math.max(data.recentMatches?.length || 1, 1) * 100}%`}}>
                    {data.recentMatches?.filter((m: any) => m.mutualScore < 50).length || 0}
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm text-muted">
              Showing distribution across {data.recentMatches?.length || 0} recent matches
            </p>
          </div>
          <div className="card">
            <h4 className="mb-4 font-semibold">Top Matches</h4>
            <div className="space-y-2">
              {data.recentMatches?.sort((a: any, b: any) => b.mutualScore - a.mutualScore).slice(0, 5).map((match: any, idx: number) => {
                const newFruitEmoji = match.newFruitType === 'apple' ? '🍎' : match.newFruitType === 'orange' ? '🍊' : '🍐';
                const matchedFruitEmoji = match.matchedFruitType === 'apple' ? '🍎' : match.matchedFruitType === 'orange' ? '🍊' : '🍐';
                const shortNewId = match.newFruitId.split(':')[1]?.substring(0, 6) || match.newFruitId.substring(0, 6);
                const shortMatchedId = match.matchedFruitId.split(':')[1]?.substring(0, 6) || match.matchedFruitId.substring(0, 6);

                return (
                  <div
                    key={match.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-md transition-all"
                    onClick={() => setSelectedMatch(match)}
                  >
                    {/* Rank */}
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-600">
                      <span className="text-xs font-bold text-gray-600 dark:text-gray-400">#{idx + 1}</span>
                    </div>

                    {/* Match Info */}
                    <div className="flex items-center gap-2 flex-1 ml-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xl">{newFruitEmoji}</span>
                        <div className="flex flex-col">
                          <span className="text-xs font-medium capitalize">{match.newFruitType}</span>
                          <code className="text-[10px] text-muted">{shortNewId}</code>
                        </div>
                      </div>

                      <span className="text-base mx-1">💕</span>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xl">{matchedFruitEmoji}</span>
                        <div className="flex flex-col">
                          <span className="text-xs font-medium capitalize">{match.matchedFruitType}</span>
                          <code className="text-[10px] text-muted">{shortMatchedId}</code>
                        </div>
                      </div>
                    </div>

                    {/* Score */}
                    <div className={`px-3 py-1 rounded-full font-bold text-sm ${
                      match.mutualScore >= 90
                        ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                        : match.mutualScore >= 70
                        ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300'
                        : match.mutualScore >= 50
                        ? 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
                    }`}>
                      {match.mutualScore}%
                    </div>
                  </div>
                );
              }) || <p className="text-sm text-muted">No matches yet</p>}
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

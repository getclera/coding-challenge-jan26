import type { MatchMetrics } from "./page";

export interface DashboardData {
  metrics: MatchMetrics;
  recentMatches?: Array<{
    id: string;
    newFruitId: string;
    newFruitType: string;
    matchedFruitId: string;
    matchedFruitType: string;
    mutualScore: number;
    createdAt: string;
  }>;
}

export async function getDashboardData(): Promise<DashboardData> {
  try {
    const response = await fetch("http://127.0.0.1:54321/functions/v1/analytics", {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    const metrics: MatchMetrics = {
      totalApples: data.totalApples || 0,
      totalOranges: data.totalOranges || 0,
      totalMatches: data.totalMatches || 0,
      successRate: data.avgMatchScore || 0,
    };

    return {
      metrics,
      recentMatches: data.recentMatches || [],
    };
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return {
      metrics: {
        totalApples: 0,
        totalOranges: 0,
        totalMatches: 0,
        successRate: 0,
      },
      recentMatches: [],
    };
  }
}

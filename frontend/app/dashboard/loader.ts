import { getDashboardAnalytics, getAllMatches } from "@/lib/api";

export interface MatchMetrics {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  successRate: number;
}

export interface DashboardData {
  metrics: MatchMetrics;
  recentMatches: Array<{
    id: string;
    appleId: string;
    orangeId: string;
    score: number;
    announcement: string;
    createdAt: string;
  }>;
}

/**
 * Server-side data loader for the dashboard page.
 *
 * Fetches real data from SurrealDB.
 */
export async function getDashboardData(): Promise<DashboardData> {
  try {
    const [analytics, matches] = await Promise.all([
      getDashboardAnalytics(),
      getAllMatches(),
    ]);

    const metrics: MatchMetrics = {
      totalApples: analytics.totalApples,
      totalOranges: analytics.totalOranges,
      totalMatches: analytics.totalMatches,
      successRate: analytics.totalMatches > 0 ? 100 : 0, // All created matches are successful
    };

    const recentMatches = matches.slice(0, 10).map((match) => ({
      id: match.id,
      appleId: match.appleId,
      orangeId: match.orangeId,
      score: match.mutualScore,
      announcement: match.announcement,
      createdAt: match.createdAt,
    }));

    return { metrics, recentMatches };
  } catch (error) {
    console.error("Failed to load dashboard data:", error);

    // Return empty data on error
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

const SUPABASE_URL =
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "http://localhost:54321";

export interface ScoreDistribution {
  low: number;
  medium: number;
  high: number;
  excellent: number;
}

export interface TopPair {
  id: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  llmResponse?: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalApples: number;
  totalOranges: number;
  totalMatches: number;
  avgMutualScore: number;
  avgAppleToOrange: number;
  avgOrangeToApple: number;
  matchCoverage: number;
  scoreDistribution: ScoreDistribution;
  topPairs: TopPair[];
}

const EMPTY_METRICS: DashboardMetrics = {
  totalApples: 0,
  totalOranges: 0,
  totalMatches: 0,
  avgMutualScore: 0,
  avgAppleToOrange: 0,
  avgOrangeToApple: 0,
  matchCoverage: 0,
  scoreDistribution: { low: 0, medium: 0, high: 0, excellent: 0 },
  topPairs: [],
};

export async function getDashboardData(): Promise<DashboardMetrics> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/get-metrics`, {
      next: { revalidate: 10 },
    });

    if (!res.ok) {
      console.error(`get-metrics failed: ${res.status}`);
      return EMPTY_METRICS;
    }

    return (await res.json()) as DashboardMetrics;
  } catch (error) {
    console.error("Failed to fetch dashboard metrics:", error);
    return EMPTY_METRICS;
  }
}

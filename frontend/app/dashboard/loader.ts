import { runEffectOr } from "../../lib/utils";
import {
  getMetrics,
  type DashboardMetrics,
  type ScoreDistribution,
  type TopPair,
} from "../../lib/api";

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
  return runEffectOr(getMetrics(), EMPTY_METRICS);
}

export type { DashboardMetrics, ScoreDistribution, TopPair };

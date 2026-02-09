import { cache } from "react";
import { Effect, pipe } from "effect";
import type { MatchMetrics } from "./page";
import {
  countFruits,
  countMatches,
  countMatchedFruits,
  getRecentMatches,
  getMatchScores,
  getUnmatchedFruits,
  getAllPreferences,
  getAllAttributes,
  type SurrealError,
  type MatchResult,
  type StoredFruit,
  type FruitPreferences,
  type FruitAttributes,
} from "@/lib/surrealdb";
import { API_CONFIG } from "@/lib/constants";

// =============================================================================
// TYPES
// =============================================================================

export interface MatchScoreData {
  mutual_score: number;
  apple_to_orange_score: number;
  orange_to_apple_score: number;
  confidence: number;
}

export interface UnmatchedData {
  apples: StoredFruit[];
  oranges: StoredFruit[];
}

export interface PreferencesData {
  apples: FruitPreferences[];
  oranges: FruitPreferences[];
}

export interface AttributesData {
  apples: FruitAttributes[];
  oranges: FruitAttributes[];
}

export interface DashboardData {
  metrics: MatchMetrics;
  recentMatches: MatchResult[];
  matchScores: MatchScoreData[];
  unmatched: UnmatchedData;
  preferences: PreferencesData;
  attributes: AttributesData;
}

// =============================================================================
// EFFECT HELPERS
// =============================================================================

/**
 * Wrap an effect with a fallback value on error.
 * Enables partial failure: if one query fails, others still succeed
 * and the dashboard shows whatever data it could load.
 */
const withDefault = <T>(effect: Effect.Effect<T, SurrealError>, fallback: T) =>
  pipe(
    effect,
    Effect.catchAll((error) => {
      console.error("Query failed, using fallback:", error);
      return Effect.succeed(fallback);
    }),
  );

// =============================================================================
// DATA LOADER
// =============================================================================

/**
 * Server-side data loader for the dashboard page.
 *
 * Wrapped with React `cache()` so that multiple server components calling
 * this in the same request share one execution instead of triggering
 * duplicate database queries.
 *
 * Runs all 9 SurrealDB queries in parallel via Effect.all.
 * Each query has its own fallback, so a single failure won't
 * take down the entire dashboard — only its section shows zeros/empty.
 */
export const getDashboardData = cache(async (): Promise<DashboardData> => {
  const program = pipe(
    // Run all queries in parallel, each with its own fallback
    Effect.all(
      {
        totalApples: withDefault(countFruits("apple"), 0),
        totalOranges: withDefault(countFruits("orange"), 0),
        totalMatches: withDefault(countMatches(), 0),
        matchedFruits: withDefault(countMatchedFruits(), {
          apples: 0,
          oranges: 0,
        }),
        recentMatches: withDefault(getRecentMatches(API_CONFIG.RECENT_MATCHES_LIMIT), []),
        matchScores: withDefault(getMatchScores(), []),
        unmatched: withDefault(getUnmatchedFruits(), {
          apples: [],
          oranges: [],
        }),
        preferences: withDefault(getAllPreferences(), {
          apples: [],
          oranges: [],
        }),
        attributes: withDefault(getAllAttributes(), {
          apples: [],
          oranges: [],
        }),
      },
      { concurrency: "unbounded" },
    ),
    // Transform aggregated results into DashboardData
    Effect.map((data): DashboardData => {
      const totalFruits = data.totalApples + data.totalOranges;
      const totalMatchedFruits =
        data.matchedFruits.apples + data.matchedFruits.oranges;
      const successRate =
        totalFruits > 0
          ? Math.round((totalMatchedFruits / totalFruits) * 100)
          : 0;

      return {
        metrics: {
          totalApples: data.totalApples,
          totalOranges: data.totalOranges,
          totalMatches: data.totalMatches,
          successRate,
        },
        recentMatches: data.recentMatches,
        matchScores: data.matchScores,
        unmatched: data.unmatched,
        preferences: data.preferences,
        attributes: data.attributes,
      };
    }),
  );

  return Effect.runPromise(program);
});

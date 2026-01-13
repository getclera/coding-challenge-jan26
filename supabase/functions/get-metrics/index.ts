/**
 * Get Metrics Edge Function
 *
 * Returns aggregated metrics from SurrealDB including:
 * - Total fruit counts (apples, oranges)
 * - Match statistics (total matches, average scores)
 * - Progressive aggregation metrics
 *
 * GET /get-metrics - Returns all metrics
 */

import {closeDb, getFruitCounts, getMatchCount, getMetrics,} from "../_shared/surrealdb.ts";

// CORS headers
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

interface MetricsResponse {
  success: boolean;
  data: {
    counts: {
      apples: number;
      oranges: number;
      totalMatches: number;
    };
    appleMetrics: {
      totalMatches: number;
      averageScore: number;
      scoreStdDev: number;
      averageResponseTimeMs: number;
      violationBuckets: [number, number, number, number];
      scoreDistribution: [number, number, number, number, number];
      maxScore: number;
    } | null;
    orangeMetrics: {
      totalMatches: number;
      averageScore: number;
      scoreStdDev: number;
      averageResponseTimeMs: number;
      violationBuckets: [number, number, number, number];
      scoreDistribution: [number, number, number, number, number];
      maxScore: number;
    } | null;
  };
}

/**
 * Calculate derived statistics from progressive aggregation
 */
function calculateDerivedStats(metrics: {
  total_matches: number;
  sum_scores: number;
  sum_squared_scores: number;
  sum_response_time_ms: number;
  violation_buckets: [number, number, number, number];
  score_distribution: [number, number, number, number, number];
  max_score: number;
}) {
  const n = metrics.total_matches;

  if (n === 0) {
    return {
      totalMatches: 0,
      averageScore: 0,
      scoreStdDev: 0,
      averageResponseTimeMs: 0,
      violationBuckets: metrics.violation_buckets,
      scoreDistribution: metrics.score_distribution,
      maxScore: 0,
    };
  }

  const averageScore = metrics.sum_scores / n;
  const variance = (metrics.sum_squared_scores / n) - (averageScore * averageScore);
  const scoreStdDev = Math.sqrt(Math.max(0, variance)); // Ensure non-negative
  const averageResponseTimeMs = metrics.sum_response_time_ms / n;

  return {
    totalMatches: n,
    averageScore,
    scoreStdDev,
    averageResponseTimeMs,
    violationBuckets: metrics.violation_buckets,
    scoreDistribution: metrics.score_distribution,
    maxScore: metrics.max_score,
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {headers: corsHeaders});
  }

  if (req.method !== "GET") {
    return new Response(
        JSON.stringify({error: "Method not allowed"}),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 405}
    );
  }

  try {
    // Get fruit counts
    const counts = await getFruitCounts();
    const totalMatches = await getMatchCount();

    // Get progressive metrics
    let appleMetrics = null;
    let orangeMetrics = null;

    try {
      const appleRaw = await getMetrics("apples");
      appleMetrics = calculateDerivedStats(appleRaw);
    } catch (e) {
      console.log("No apple metrics found:", e);
    }

    try {
      const orangeRaw = await getMetrics("oranges");
      orangeMetrics = calculateDerivedStats(orangeRaw);
    } catch (e) {
      console.log("No orange metrics found:", e);
    }

    await closeDb();

    const response: MetricsResponse = {
      success: true,
      data: {
        counts: {
          apples: counts.apples,
          oranges: counts.oranges,
          totalMatches,
        },
        appleMetrics,
        orangeMetrics,
      },
    };

    return new Response(JSON.stringify(response), {
      headers: {...corsHeaders, "Content-Type": "application/json"},
    });

  } catch (error) {
    await closeDb();
    console.error("Error in get-metrics:", error);
    return new Response(
        JSON.stringify({
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 500}
    );
  }
});

import "@supabase/functions-js/edge-runtime.d.ts";
import { querySurreal } from "../_shared/surrealdb.ts";

/**
 * Dashboard metrics edge function.
 * Queries SurrealDB for aggregate matchmaking statistics.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CountResult {
  count: number;
}

interface AvgResult {
  avgMutual: number;
  avgA2O: number;
  avgO2A: number;
}

interface MatchEdge {
  id: string;
  in: string;
  out: string;
  apple_to_orange_score: number;
  orange_to_apple_score: number;
  mutual_score: number;
  llm_response?: string;
  created_at: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Batch 1: simple counts + averages + top pairs + all scores
    const results = await querySurreal<unknown>(`
      SELECT count() AS count FROM apple GROUP ALL;
      SELECT count() AS count FROM orange GROUP ALL;
      SELECT count() AS count FROM matched GROUP ALL;
      SELECT
        math::mean(mutual_score) AS avgMutual,
        math::mean(apple_to_orange_score) AS avgA2O,
        math::mean(orange_to_apple_score) AS avgO2A
      FROM matched GROUP ALL;
      SELECT * FROM matched ORDER BY mutual_score DESC LIMIT 10;
      SELECT mutual_score FROM matched;
    `);

    const totalApples = ((results[0]?.result as CountResult[])?.[0]?.count) ?? 0;
    const totalOranges = ((results[1]?.result as CountResult[])?.[0]?.count) ?? 0;
    const totalMatches = ((results[2]?.result as CountResult[])?.[0]?.count) ?? 0;

    const avgRow = (results[3]?.result as AvgResult[])?.[0];
    const avgMutualScore = avgRow?.avgMutual ?? 0;
    const avgAppleToOrange = avgRow?.avgA2O ?? 0;
    const avgOrangeToApple = avgRow?.avgO2A ?? 0;

    const topPairs = (results[4]?.result as MatchEdge[]) ?? [];

    // Batch 2: match coverage — distinct fruit IDs from both sides
    const coverageResults = await querySurreal<unknown>(`
      SELECT VALUE in FROM matched;
      SELECT VALUE out FROM matched;
    `);
    const inIds = (coverageResults[0]?.result ?? []) as string[];
    const outIds = (coverageResults[1]?.result ?? []) as string[];
    const distinctFruitIds = new Set([...inIds, ...outIds]);
    const totalFruits = totalApples + totalOranges;
    const matchCoverage = totalFruits > 0
      ? Math.round((distinctFruitIds.size / totalFruits) * 100)
      : 0;

    // Score distribution from all scores (results[5])
    const allScores = (results[5]?.result ?? []) as Array<{ mutual_score: number }>;
    const buckets = { low: 0, medium: 0, high: 0, excellent: 0 };
    for (const row of allScores) {
      const s = row.mutual_score;
      if (s >= 0.85) buckets.excellent++;
      else if (s >= 0.7) buckets.high++;
      else if (s >= 0.5) buckets.medium++;
      else buckets.low++;
    }

    const metrics = {
      totalApples,
      totalOranges,
      totalMatches,
      avgMutualScore: Math.round(avgMutualScore * 1000) / 1000,
      avgAppleToOrange: Math.round(avgAppleToOrange * 1000) / 1000,
      avgOrangeToApple: Math.round(avgOrangeToApple * 1000) / 1000,
      matchCoverage,
      scoreDistribution: buckets,
      topPairs: topPairs.map((p) => ({
        id: p.id,
        appleId: p.in,
        orangeId: p.out,
        appleToOrangeScore: p.apple_to_orange_score,
        orangeToAppleScore: p.orange_to_apple_score,
        mutualScore: p.mutual_score,
        llmResponse: p.llm_response,
        createdAt: p.created_at,
      })),
    };

    return new Response(JSON.stringify(metrics), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error fetching metrics:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch metrics",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
    );
  }
});

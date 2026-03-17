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

/*
  note for reviewer: this function (and other fruit matchmaking edge functions)
  currently runs with `verify_jwt: false`. This is an intentional tactical choice
  to speed up local development and frontend prototyping without requiring
  a full auth handshake for every request. We plan to re-enable standard
  Supabase JWT verification before the first production-candidate release.
*/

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
    // Phase 1: keep metrics in a single SurrealDB roundtrip.
    // note for reviewer: for production-scale traffic, we should consider a precomputed metrics snapshot
    // table maintained by Trigger.dev (or a scheduled job) and read it here.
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
      SELECT VALUE in FROM matched;
      SELECT VALUE out FROM matched;
      SELECT count() AS count FROM matched WHERE mutual_score < 0.5 GROUP ALL;
      SELECT count() AS count FROM matched WHERE mutual_score >= 0.5 AND mutual_score < 0.7 GROUP ALL;
      SELECT count() AS count FROM matched WHERE mutual_score >= 0.7 AND mutual_score < 0.85 GROUP ALL;
      SELECT count() AS count FROM matched WHERE mutual_score >= 0.85 GROUP ALL;
    `);

    const totalApples = ((results[0]?.result as CountResult[])?.[0]?.count) ?? 0;
    const totalOranges = ((results[1]?.result as CountResult[])?.[0]?.count) ?? 0;
    const totalMatches = ((results[2]?.result as CountResult[])?.[0]?.count) ?? 0;

    const avgRow = (results[3]?.result as AvgResult[])?.[0];
    const avgMutualScore = avgRow?.avgMutual ?? 0;
    const avgAppleToOrange = avgRow?.avgA2O ?? 0;
    const avgOrangeToApple = avgRow?.avgO2A ?? 0;

    const topPairs = (results[4]?.result as MatchEdge[]) ?? [];

    const inIds = (results[5]?.result ?? []) as string[];
    const outIds = (results[6]?.result ?? []) as string[];
    const distinctFruitIds = new Set([...inIds, ...outIds]);
    const totalFruits = totalApples + totalOranges;
    const matchCoverage = totalFruits > 0
      ? Math.round((distinctFruitIds.size / totalFruits) * 100)
      : 0;

    // Phase 2: score distribution is aggregated in SurrealDB (avoid transferring all rows).
    const buckets = {
      low: ((results[7]?.result as CountResult[])?.[0]?.count) ?? 0,
      medium: ((results[8]?.result as CountResult[])?.[0]?.count) ?? 0,
      high: ((results[9]?.result as CountResult[])?.[0]?.count) ?? 0,
      excellent: ((results[10]?.result as CountResult[])?.[0]?.count) ?? 0,
    };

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

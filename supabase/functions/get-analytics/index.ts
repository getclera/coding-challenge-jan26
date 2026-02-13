import "@supabase/functions-js/edge-runtime.d.ts";
import { surrealQuery } from "../_shared/db.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const results = await surrealQuery(`
      SELECT seekerToCandidate, candidateToSeeker, mutualScore,
             in AS seekerId, out AS candidateId
      FROM matched_with;
      SELECT count() AS total FROM apple GROUP ALL;
      SELECT count() AS total FROM orange GROUP ALL
    `);

    const matches = (results[0].result as {
      seekerToCandidate: number;
      candidateToSeeker: number;
      mutualScore: number;
      seekerId: string;
      candidateId: string;
    }[]) ?? [];

    const appleCount = ((results[1].result as { total: number }[])?.[0]?.total) ?? 0;
    const orangeCount = ((results[2].result as { total: number }[])?.[0]?.total) ?? 0;

    if (matches.length === 0) {
      return new Response(JSON.stringify({
        avgMutualScore: 0,
        distribution: [],
        scatterData: [],
        criterionFulfillment: [],
        poolSizes: { apples: appleCount, oranges: orangeCount, matches: 0 },
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const avgMutualScore =
      matches.reduce((sum, m) => sum + m.mutualScore, 0) / matches.length;

    const buckets = Array.from({ length: 10 }, (_, i) => ({
      label: `${(i * 10)}–${(i + 1) * 10}%`,
      min: i * 0.1,
      max: (i + 1) * 0.1,
      count: 0,
    }));
    for (const m of matches) {
      const idx = Math.min(Math.floor(m.mutualScore * 10), 9);
      buckets[idx].count++;
    }

    const scatterData = matches.map((m) => ({
      seekerToCandidate: m.seekerToCandidate,
      candidateToSeeker: m.candidateToSeeker,
      mutualScore: m.mutualScore,
    }));

    const criterionFulfillment = await computeCriterionFulfillment();

    return new Response(JSON.stringify({
      avgMutualScore,
      distribution: buckets.map((b) => ({ label: b.label, count: b.count })),
      scatterData,
      criterionFulfillment,
      poolSizes: { apples: appleCount, oranges: orangeCount, matches: matches.length },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

const CRITERIA = ["size", "weight", "hasStem", "hasLeaf", "hasWorm", "shineFactor", "hasChemicals"] as const;

async function computeCriterionFulfillment() {
  const results = await surrealQuery(`
    SELECT in AS seekerId, out AS candidateId FROM matched_with;
    SELECT id, attributes, preferences FROM apple;
    SELECT id, attributes, preferences FROM orange
  `);

  const edges = (results[0].result as { seekerId: string; candidateId: string }[]) ?? [];
  const apples = (results[1].result as { id: string; attributes: Record<string, unknown>; preferences: Record<string, unknown> }[]) ?? [];
  const oranges = (results[2].result as { id: string; attributes: Record<string, unknown>; preferences: Record<string, unknown> }[]) ?? [];

  const byId = new Map<string, { attributes: Record<string, unknown>; preferences: Record<string, unknown> }>();
  for (const f of [...apples, ...oranges]) {
    byId.set(f.id, { attributes: f.attributes, preferences: f.preferences });
  }

  const stats: Record<string, { specified: number; fulfilled: number }> = {};
  for (const c of CRITERIA) {
    stats[c] = { specified: 0, fulfilled: 0 };
  }

  for (const edge of edges) {
    const seeker = byId.get(edge.seekerId);
    const candidate = byId.get(edge.candidateId);
    if (!seeker || !candidate) continue;

    for (const c of CRITERIA) {
      const pref = seeker.preferences[c];
      if (pref === undefined || pref === null) continue;

      stats[c].specified++;

      const attr = candidate.attributes[c];
      if (c === "size" || c === "weight") {
        const range = pref as { min?: number; max?: number };
        const val = attr as number | null;
        if (val !== null && val !== undefined) {
          const aboveMin = range.min === undefined || val >= range.min;
          const belowMax = range.max === undefined || val <= range.max;
          if (aboveMin && belowMax) stats[c].fulfilled++;
        }
      } else if (c === "shineFactor") {
        const acceptable = Array.isArray(pref) ? pref : [pref];
        if (acceptable.includes(attr)) stats[c].fulfilled++;
      } else {
        if (attr === pref) stats[c].fulfilled++;
      }
    }
  }

  return CRITERIA.map((c) => ({
    criterion: c,
    specified: stats[c].specified,
    fulfilled: stats[c].fulfilled,
    rate: stats[c].specified > 0 ? stats[c].fulfilled / stats[c].specified : null,
  }));
}

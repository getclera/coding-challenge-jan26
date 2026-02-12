import "@supabase/functions-js/edge-runtime.d.ts";
import { getDb } from "../_shared/db.ts";

interface DbFruit {
  id: unknown;
  type: string;
  attributes: unknown;
  preferences: unknown;
}

interface DbMatch {
  id: unknown;
  newFruitId: unknown;
  matchedFruitId: unknown;
  mutualScore: number;
  createdAt?: string;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const db = await getDb();
    const [fruits, matches] = await Promise.all([
      db.select("fruits"),
      db.select("matches"),
    ]);

    const apples = fruits.filter((f: DbFruit) => f.type === "apple");
    const oranges = fruits.filter((f: DbFruit) => f.type === "orange");
    const avgScore = matches.length > 0
      ? matches.reduce((sum: number, m: DbMatch) => sum + (m.mutualScore || 0), 0) / matches.length
      : 0;

    const recentMatches = matches
      .sort((a: DbMatch, b: DbMatch) => {
        const aTime = new Date(a.createdAt || 0).getTime();
        const bTime = new Date(b.createdAt || 0).getTime();
        return bTime - aTime;
      })
      .slice(0, 10);

    const fruitTypeMap = new Map<string, string>();
    fruits.forEach((f: DbFruit) => {
      if (f.id && f.type) {
        const idStr = f.id?.toString() || String(f.id);
        fruitTypeMap.set(idStr, f.type);
      }
    });

    const recentMatchesWithTypes = recentMatches.map((m: DbMatch, index: number) => {
      const newFruitIdStr = m.newFruitId?.toString() || String(m.newFruitId);
      const matchedFruitIdStr = m.matchedFruitId?.toString() || String(m.matchedFruitId);

      // For old matches without createdAt, create timestamps going backwards from now
      // This gives them realistic relative times instead of all being "just now"
      const fallbackTime = new Date(Date.now() - (index * 60000)).toISOString(); // 1 minute apart

      return {
        id: m.id?.toString() || String(m.id),
        newFruitId: newFruitIdStr,
        newFruitType: fruitTypeMap.get(newFruitIdStr) || 'unknown',
        matchedFruitId: matchedFruitIdStr,
        matchedFruitType: fruitTypeMap.get(matchedFruitIdStr) || 'unknown',
        mutualScore: m.mutualScore,
        createdAt: m.createdAt || fallbackTime,
      };
    });

    return new Response(JSON.stringify({
      totalApples: apples.length,
      totalOranges: oranges.length,
      totalMatches: matches.length,
      avgMatchScore: Math.round(avgScore),
      recentMatches: recentMatchesWithTypes,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch analytics",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

import { getDb } from "../_shared/db.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const fruitId = url.searchParams.get("id");

    if (!fruitId) {
      return new Response(JSON.stringify({ error: "Missing fruit ID" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const db = await getDb();
    const allFruits = await db.select("fruits");
    const fruitData = allFruits.find((f: any) => {
      const fIdStr = f.id?.toString() || String(f.id);
      return fIdStr === fruitId;
    });

    if (!fruitData) {
      return new Response(JSON.stringify({ error: "Fruit not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(fruitData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error fetching fruit:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch fruit",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

import "@supabase/functions-js/edge-runtime.d.ts";
import { getDb } from "../_shared/db.ts";
import rawData from "../../../data/raw_apples_and_oranges.json" with { type: "json" };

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
    const inserted = [];

    for (const fruit of rawData) {
      const result = await db.create("fruits", {
        type: fruit.type,
        attributes: fruit.attributes,
        preferences: fruit.preferences,
      });
      inserted.push(result);
    }

    const apples = rawData.filter((f) => f.type === "apple").length;
    const oranges = rawData.filter((f) => f.type === "orange").length;

    return new Response(JSON.stringify({
      success: true,
      message: `Seeded ${rawData.length} fruits (${apples} apples, ${oranges} oranges)`,
      counts: { total: rawData.length, apples, oranges },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error seeding data:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to seed data",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

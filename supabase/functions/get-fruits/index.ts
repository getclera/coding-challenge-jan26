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
    const url = new URL(req.url);
    const type = url.searchParams.get("type");

    const queries: string[] = [];

    if (!type || type === "apple") {
      queries.push(`
        SELECT
          id, attributes, communication, createdAt,
          array::len(messages) AS messageCount,
          messages[array::len(messages) - 1] AS lastMessage,
          count(->matched_with) + count(<-matched_with) AS matchCount
        FROM apple ORDER BY createdAt DESC
      `);
    }

    if (!type || type === "orange") {
      queries.push(`
        SELECT
          id, attributes, communication, createdAt,
          array::len(messages) AS messageCount,
          messages[array::len(messages) - 1] AS lastMessage,
          count(->matched_with) + count(<-matched_with) AS matchCount
        FROM orange ORDER BY createdAt DESC
      `);
    }

    if (queries.length === 0) {
      return new Response(JSON.stringify({ error: "Invalid type parameter" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = await surrealQuery(queries.join(";\n"));
    const fruits = results.flatMap((r) => r.result as unknown[]);

    return new Response(JSON.stringify(fruits), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

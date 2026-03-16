import { querySurreal } from "../_shared/surrealdb.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ConversationRow {
  id: string;
  fruit_type: string;
  fruit_id?: string;
  status: string;
  created_at: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET") {
    return new Response("Method not allowed", {
      status: 405,
      headers: corsHeaders,
    });
  }

  try {
    const url = new URL(req.url);
    const limit = Number(url.searchParams.get("limit") ?? "50");
    const status = url.searchParams.get("status");

    const safeLimit = Number.isFinite(limit) && limit > 0 && limit <= 200
      ? limit
      : 50;

    const statusFilter = status
      ? `WHERE status = $status`
      : "";

    const sql = `
      SELECT id, fruit_type, fruit_id, status, created_at
      FROM conversation
      ${statusFilter}
      ORDER BY created_at DESC
      LIMIT ${safeLimit};
    `;

    const results = await querySurreal<ConversationRow[]>(sql, status ? { status } : undefined);
    const rows = (results[0]?.result ?? []) as ConversationRow[];

    return new Response(JSON.stringify(rows), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching conversations:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch conversations",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});


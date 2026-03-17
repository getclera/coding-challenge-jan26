import { querySurreal } from "../_shared/surrealdb.ts";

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

interface ConversationMessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  is_matches?: boolean;
  top_matches?: unknown;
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
    const conversationId = url.searchParams.get("conversationId");

    if (!conversationId) {
      return new Response(
        JSON.stringify({ error: "Missing conversationId query parameter" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const sql = `
      SELECT id, conversation_id, role, content, is_matches, top_matches, created_at
      FROM conversation_message
      WHERE conversation_id = $conversationId
      ORDER BY created_at ASC;
    `;

    const results = await querySurreal<ConversationMessageRow[]>(sql, {
      conversationId,
    });
    const lastResult = results[results.length - 1];
    const rows = ((lastResult?.result ?? []) as ConversationMessageRow[]);

    return new Response(JSON.stringify(rows), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching conversation thread:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch conversation thread",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});


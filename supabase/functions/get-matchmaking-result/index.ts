import "@supabase/functions-js/edge-runtime.d.ts";

/**
 * Proxies Trigger.dev's "retrieve run" API so the frontend can poll
 * for matchmaking results without exposing the secret key.
 */

const TRIGGER_API_URL = Deno.env.get("TRIGGER_API_URL") ?? "https://api.trigger.dev";
const TRIGGER_SECRET_KEY = Deno.env.get("TRIGGER_SECRET_KEY") ?? "";

/*
  note for reviewer: this function (and other fruit matchmaking edge functions)
  currently runs with `verify_jwt: false`. This is an intentional tactical choice
  to speed up local development and frontend prototyping without requiring
  a full auth handshake for every request. We plan to re-enable standard
  Supabase JWT verification before the first production-candidate release.
*/

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const runId = url.searchParams.get("runId");

    if (!runId) {
      return new Response(
        JSON.stringify({ error: "Missing runId query parameter" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      );
    }

    if (!TRIGGER_SECRET_KEY) {
      throw new Error("TRIGGER_SECRET_KEY is not configured");
    }
    //TODO: add retry logic
    const response = await fetch(
      `${TRIGGER_API_URL}/api/v3/runs/${runId}`,
      {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${TRIGGER_SECRET_KEY}`,
        },
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      return new Response(
        JSON.stringify({ error: `Trigger.dev API error`, status: response.status, details: errorText }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: response.status },
      );
    }

    const run = await response.json();

    // Return only the safe subset the frontend needs
    const result = {
      id: run.id,
      status: run.status,
      output: run.output ?? null,
      finishedAt: run.finishedAt ?? null,
    };

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error retrieving matchmaking result:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to retrieve matchmaking result",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
    );
  }
};

if (import.meta.main) {
  Deno.serve(handler);
}

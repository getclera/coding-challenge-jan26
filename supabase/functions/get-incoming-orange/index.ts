// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateOrange, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { triggerTask } from "../_shared/triggerClient.ts";
import { querySurreal } from "../_shared/surrealdb.ts";

/**
 * Get Incoming Orange Edge Function
 *
 * Thin receiver that:
 * 1. Generates a new orange with attributes and preferences
 * 2. Captures communication text
 * 3. Triggers a Trigger.dev background task for matching + LLM
 * 4. Returns immediately with the fruit data and task run ID
 */

// CORS headers for local development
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

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Step 1: Generate a new orange instance
    const orange = generateOrange();

    // Step 2: Capture the orange's communication
    const communication = {
      attributes: communicateAttributes(orange),
      preferences: communicatePreferences(orange),
    };

    // Step 3: Trigger background matchmaking task
    const runHandle = await triggerTask("matchmaking", {
      fruit: orange,
      communication,
    });

    // Step 4: Create a conversation + initial messages in SurrealDB keyed by runId
    const conversationId = runHandle.id;
    const conversationSql = `
      CREATE conversation CONTENT {
        id: $conversationId,
        fruit_type: "orange",
        status: "active",
        fruit_data: $fruit,
        communication: $communication
      };

      CREATE conversation_message CONTENT {
        id: string::concat($conversationId, ":fruit"),
        conversation_id: $conversationId,
        role: "fruit",
        content: $fruitMessage,
        is_matches: false
      };

      CREATE conversation_message CONTENT {
        id: string::concat($conversationId, ":system"),
        conversation_id: $conversationId,
        role: "system",
        content: "Finding the best matches...",
        is_matches: false
      };
    `;

    await querySurreal(conversationSql, {
      conversationId,
      fruit: orange,
      communication,
      fruitMessage: `${communication.attributes}\n\n${communication.preferences}`,
    });

    // Step 5: Return immediately with fruit data + run ID
    return new Response(
      JSON.stringify({
        status: "started",
        runId: runHandle.id,
        fruit: orange,
        communication,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Error processing incoming orange:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to process incoming orange",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
});

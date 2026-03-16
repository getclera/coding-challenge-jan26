// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateOrange, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { triggerTask } from "../_shared/triggerClient.ts";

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

    // Step 4: Return immediately with fruit data + run ID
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

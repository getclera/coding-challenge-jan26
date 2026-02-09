// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateOrange, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { storeFruit, getAllFruits, storeMatches, type MatchInput } from "../_shared/surrealdb.ts";
import { findMatches } from "../_shared/matching.ts";
import { generateMatchSummary, generateMatchNotifications } from "../_shared/llm.ts";
import { type AdminConfig, DEFAULT_ADMIN_CONFIG, validateConfig } from "../_shared/config.ts";

/**
 * Get Incoming Orange Edge Function
 *
 * Task Flow:
 * 1. Generate a new orange instance
 * 2. Capture the new orange's communication (attributes and preferences)
 * 3. Store the new orange in SurrealDB
 * 4. Match the new orange to existing apples
 * 5. Communicate matching results back to the orange via LLM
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
    // Parse and validate optional config from request body
    let config: Partial<AdminConfig> = {};
    try {
      const body = await req.json();
      if (body.config && typeof body.config === "object") {
        config = validateConfig(body.config);
      }
    } catch {
      // No body or invalid JSON — use defaults
    }
    const resolved = { ...DEFAULT_ADMIN_CONFIG, ...config };

    // Step 1: Generate a new orange instance
    const orange = generateOrange();

    // Step 2: Capture the orange's communication
    // The orange expresses its attributes and preferences
    const orangeAttrs = communicateAttributes(orange);
    const orangePrefs = communicatePreferences(orange);

    // Step 3: Store the new orange in SurrealDB
    const storedOrange = await storeFruit(orange);
    console.log(`Stored orange with ID: ${storedOrange.id}`);

    // Step 4: Match the new orange to existing apples
    const apples = await getAllFruits("apple");
    const matchResult = findMatches(storedOrange, apples, resolved);
    console.log(`Found ${matchResult.matches.length} matches from ${matchResult.totalCandidates} apples (config: limit=${resolved.limit}, minScore=${resolved.minScore}, minConf=${resolved.minConfidence})`);

    // Step 5: Store matches in the graph database
    const matchInputs: MatchInput[] = matchResult.matches.map(m => ({
      appleId: m.fruit.id,
      orangeId: storedOrange.id,
      appleToOrangeScore: m.candidateToSearcher.score,  // apple's preferences vs orange's attributes
      orangeToAppleScore: m.searcherToCandidate.score,  // orange's preferences vs apple's attributes
      mutualScore: m.mutualScore,
      confidence: m.confidence,
    }));
    
    const storedMatches = await storeMatches(matchInputs);
    console.log(`Stored ${storedMatches.length} matches in graph database`);

    // Step 6: Communicate matching results via LLM
    const [llmSummary, matchNotifications] = await Promise.all([
      generateMatchSummary(
        "orange",
        storedOrange.attributes,
        storedOrange.preferences,
        matchResult.matches,
        resolved.llmTemperature,
        resolved.llmModel,
      ),
      generateMatchNotifications(
        "orange",
        storedOrange.attributes,
        matchResult.matches,
        resolved.llmTemperature,
        resolved.llmModel,
      ),
    ]);
    console.log(`LLM summary generated, ${matchNotifications.length} match notifications generated`);

    return new Response(
      JSON.stringify({
        message: "Orange received, stored, and matched",
        orange: {
          id: storedOrange.id,
          attributes: storedOrange.attributes,
          preferences: storedOrange.preferences,
          communication: {
            attributes: orangeAttrs,
            preferences: orangePrefs,
          },
        },
        config: resolved,
        matching: {
          totalCandidates: matchResult.totalCandidates,
          llmSummary,
          matchNotifications,
          topMatches: matchResult.matches.map(m => ({
            id: m.fruit.id,
            attributes: m.fruit.attributes,
            mutualScore: m.mutualScore,
            confidence: m.confidence,
            scores: {
              orangeToApple: m.searcherToCandidate.score,
              appleToOrange: m.candidateToSearcher.score,
            },
          })),
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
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
      }
    );
  }
});

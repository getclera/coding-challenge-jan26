// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateApple, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { storeFruit, getAllFruits, storeMatches, type MatchInput } from "../_shared/surrealdb.ts";
import { findMatches } from "../_shared/matching.ts";
import { generateMatchSummary, generateMatchNotifications } from "../_shared/llm.ts";
import { type AdminConfig, DEFAULT_ADMIN_CONFIG, validateConfig } from "../_shared/config.ts";

/**
 * Get Incoming Apple Edge Function
 *
 * Task Flow:
 * 1. Generate a new apple instance
 * 2. Capture the new apple's communication (attributes and preferences)
 * 3. Store the new apple in SurrealDB
 * 4. Match the new apple to existing oranges
 * 5. Communicate matching results back to the apple via LLM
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

    // Step 1: Generate a new apple instance
    const apple = generateApple();

    // Step 2: Capture the apple's communication
    // The apple expresses its attributes and preferences
    const appleAttrs = communicateAttributes(apple);
    const applePrefs = communicatePreferences(apple);

    // Step 3: Store the new apple in SurrealDB
    const storedApple = await storeFruit(apple);
    console.log(`Stored apple with ID: ${storedApple.id}`);

    // Step 4: Match the new apple to existing oranges
    const oranges = await getAllFruits("orange");
    const matchResult = findMatches(storedApple, oranges, resolved);
    console.log(`Found ${matchResult.matches.length} matches from ${matchResult.totalCandidates} oranges (config: limit=${resolved.limit}, minScore=${resolved.minScore}, minConf=${resolved.minConfidence})`);

    // Step 5: Store matches in the graph database
    const matchInputs: MatchInput[] = matchResult.matches.map(m => ({
      appleId: storedApple.id,
      orangeId: m.fruit.id,
      appleToOrangeScore: m.searcherToCandidate.score,  // apple's preferences vs orange's attributes
      orangeToAppleScore: m.candidateToSearcher.score,  // orange's preferences vs apple's attributes
      mutualScore: m.mutualScore,
      confidence: m.confidence,
    }));
    
    const storedMatches = await storeMatches(matchInputs);
    console.log(`Stored ${storedMatches.length} matches in graph database`);

    // Step 6: Communicate matching results via LLM
    const [llmSummary, matchNotifications] = await Promise.all([
      generateMatchSummary(
        "apple",
        storedApple.attributes,
        storedApple.preferences,
        matchResult.matches,
        resolved.llmTemperature,
        resolved.llmModel,
      ),
      generateMatchNotifications(
        "apple",
        storedApple.attributes,
        matchResult.matches,
        resolved.llmTemperature,
        resolved.llmModel,
      ),
    ]);
    console.log(`LLM summary generated, ${matchNotifications.length} match notifications generated`);

    return new Response(
      JSON.stringify({
        message: "Apple received, stored, and matched",
        apple: {
          id: storedApple.id,
          attributes: storedApple.attributes,
          preferences: storedApple.preferences,
          communication: {
            attributes: appleAttrs,
            preferences: applePrefs,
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
              appleToOrange: m.searcherToCandidate.score,
              orangeToApple: m.candidateToSearcher.score,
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
    console.error("Error processing incoming apple:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to process incoming apple",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});

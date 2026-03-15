// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateApple, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { getDB, createFruit, getFruitsByType, createMatch } from "../_shared/db.ts";
import { findBestMatches, checkMustHaves } from "../_shared/matching.ts";
import type { Fruit } from "../_shared/matching.ts";
import { generateMatchAnnouncement } from "../_shared/llm.ts";
import { makeCombinedDecision } from "../_shared/decision-matrix.ts";
import type { MatchDecision } from "../_shared/decision-matrix.ts";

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
    // Step 1: Generate a new apple instance
    const apple = generateApple();

    // Step 2: Capture the apple's communication
    // The apple expresses its attributes and preferences
    const appleAttrs = communicateAttributes(apple);
    const applePrefs = communicatePreferences(apple);

    // Initialize database connection
    const db = await getDB();

    try {
      // Step 3: Store the new apple in SurrealDB
      const storedApple = await createFruit(db, {
        type: "apple",
        name: apple.name, // Include the generated name
        verified: false, // Generated fruits are not verified
        attributes: apple.attributes,
        preferences: apple.preferences,
        communication: {
          attributes: appleAttrs,
          preferences: applePrefs,
        },
      });

      // Step 4: Match the new apple to existing oranges
      // Fetch all oranges from database
      const oranges = await getFruitsByType(db, "orange");

      // Convert StoredFruit to Fruit format for matching
      const orangeCandidates: Fruit[] = oranges.map((o) => ({
        type: "orange" as const,
        attributes: o.attributes,
        preferences: o.preferences,
      }));

      // Find best matches (limit to top 5)
      const appleForMatching: Fruit = {
        type: "apple",
        attributes: apple.attributes,
        preferences: apple.preferences,
      };

      const matches = findBestMatches(appleForMatching, orangeCandidates, orangeCandidates.length);

      // Step 5: Store ALL matches for full observability (no score threshold)
      // This allows tracking of poor matches and provides complete visibility
      const MAX_MATCHES_TO_STORE = 20; // Limit to top 20 matches per fruit to prevent database bloat

      const matchesToStore = matches.slice(0, MAX_MATCHES_TO_STORE);

      const storedMatches = [];
      let topMatchAnnouncement: string | null = null;

      for (let i = 0; i < matchesToStore.length; i++) {
        const match = matchesToStore[i];
        const isTopMatch = i === 0;

        // Find the stored orange for this match
        const orange = oranges.find(
          (o) =>
            JSON.stringify(o.attributes) === JSON.stringify(match.fruit.attributes) &&
            JSON.stringify(o.preferences) === JSON.stringify(match.fruit.preferences)
        );

        if (orange) {
          try {
            // Calculate decision for all matches
            const decision = makeCombinedDecision(
              match.score.combined.score,
              match.score.combined.completeness,
              storedApple.attributes,
              storedApple.preferences,
              orange.attributes,
              orange.preferences
            );

            // Generate announcement only for top match
            let announcement = null;
            if (isTopMatch) {
              announcement = await generateMatchAnnouncement({
                apple: storedApple,
                orange: orange,
                score: match.score,
                decision: decision,
              });
              topMatchAnnouncement = announcement;
            }

            // Store the match in database with decision
            const storedMatch = await createMatch(db, {
              appleId: storedApple.id,
              orangeId: orange.id,
              appleToOrangeScore: match.score.appleToOrangeScore,
              orangeToAppleScore: match.score.orangeToAppleScore,
              mutualScore: match.score.mutualScore,
              appleToOrangeCompleteness: match.score.appleToOrange.completeness,
              orangeToAppleCompleteness: match.score.orangeToApple.completeness,
              combinedCompleteness: match.score.combined.completeness,
              decision: decision,
              announcement: announcement,
            });
            storedMatches.push(storedMatch);
          } catch (error) {
            console.error(`Failed to store match ${i}:`, error);
          }
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          apple: {
            id: storedApple.id,
            communication: {
              attributes: appleAttrs,
              preferences: applePrefs,
            },
          },
          topMatch: storedMatches.length > 0 ? {
            matchId: storedMatches[0]?.id,
            orangeId: matchesToStore[0] && oranges.find(
              (o) =>
                JSON.stringify(o.attributes) === JSON.stringify(matchesToStore[0].fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(matchesToStore[0].fruit.preferences)
            )?.id,
            score: matchesToStore[0].score,
            announcement: topMatchAnnouncement,
          } : null,
          storedMatches: storedMatches.length,
          message: storedMatches.length === 0
            ? `No matches found - no orange candidates available.`
            : `Stored ${storedMatches.length} match(es) for observability.`,
          allMatches: matches.map((m, index) => ({
            rank: index + 1,
            score: m.score,
            orangeId: oranges.find(
              (o) =>
                JSON.stringify(o.attributes) === JSON.stringify(m.fruit.attributes) &&
                JSON.stringify(o.preferences) === JSON.stringify(m.fruit.preferences)
            )?.id,
          })),
          totalCandidates: oranges.length,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
    } finally {
      // Always close database connection
      await db.close();
    }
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

// Setup type definitions for built-in Supabase Runtime APIs
import "@supabase/functions-js/edge-runtime.d.ts";
import { generateOrange, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { getDB, createFruit, getFruitsByType, createMatch } from "../_shared/db.ts";
import { findBestMatches, checkMustHaves } from "../_shared/matching.ts";
import type { Fruit } from "../_shared/matching.ts";
import { generateMatchAnnouncement } from "../_shared/llm.ts";
import { makeCombinedDecision } from "../_shared/decision-matrix.ts";
import type { MatchDecision } from "../_shared/decision-matrix.ts";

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
    // Step 1: Generate a new orange instance
    const orange = generateOrange();

    // Step 2: Capture the orange's communication
    // The orange expresses its attributes and preferences
    const orangeAttrs = communicateAttributes(orange);
    const orangePrefs = communicatePreferences(orange);

    // Initialize database connection
    const db = await getDB();

    try {
      // Step 3: Store the new orange in SurrealDB
      const storedOrange = await createFruit(db, {
        type: "orange",
        name: orange.name, // Include the generated name
        verified: false, // Generated fruits are not verified
        attributes: orange.attributes,
        preferences: orange.preferences,
        communication: {
          attributes: orangeAttrs,
          preferences: orangePrefs,
        },
      });

      // Step 4: Match the new orange to existing apples
      // Fetch all apples from database
      const apples = await getFruitsByType(db, "apple");

      // Convert StoredFruit to Fruit format for matching
      const appleCandidates: Fruit[] = apples.map((a) => ({
        type: "apple" as const,
        attributes: a.attributes,
        preferences: a.preferences,
      }));

      // Find best matches (limit to top 5)
      const orangeForMatching: Fruit = {
        type: "orange",
        attributes: orange.attributes,
        preferences: orange.preferences,
      };

      const matches = findBestMatches(orangeForMatching, appleCandidates, appleCandidates.length);

      // Step 5: Store ALL matches for full observability (no score threshold)
      // This allows tracking of poor matches and provides complete visibility
      const MAX_MATCHES_TO_STORE = 20; // Limit to top 20 matches per fruit to prevent database bloat

      const matchesToStore = matches.slice(0, MAX_MATCHES_TO_STORE);

      const storedMatches = [];
      let topMatchAnnouncement: string | null = null;

      for (let i = 0; i < matchesToStore.length; i++) {
        const match = matchesToStore[i];
        const isTopMatch = i === 0;

        // Find the stored apple for this match
        const apple = apples.find(
          (a) =>
            JSON.stringify(a.attributes) === JSON.stringify(match.fruit.attributes) &&
            JSON.stringify(a.preferences) === JSON.stringify(match.fruit.preferences)
        );

        if (apple) {
          try {
            // Calculate decision for all matches
            const decision = makeCombinedDecision(
              match.score.combined.score,
              match.score.combined.completeness,
              apple.attributes,
              apple.preferences,
              storedOrange.attributes,
              storedOrange.preferences
            );

            // Generate announcement only for top match
            let announcement = null;
            if (isTopMatch) {
              announcement = await generateMatchAnnouncement({
                apple: apple,
                orange: storedOrange,
                score: match.score,
                decision: decision,
              });
              topMatchAnnouncement = announcement;
            }

            // Store the match in database with decision
            const storedMatch = await createMatch(db, {
              appleId: apple.id,
              orangeId: storedOrange.id,
              appleToOrangeScore: match.score.orangeToAppleScore, // Swapped for orange perspective
              orangeToAppleScore: match.score.appleToOrangeScore, // Swapped for orange perspective
              mutualScore: match.score.mutualScore,
              appleToOrangeCompleteness: match.score.orangeToApple.completeness,
              orangeToAppleCompleteness: match.score.appleToOrange.completeness,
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
          orange: {
            id: storedOrange.id,
            communication: {
              attributes: orangeAttrs,
              preferences: orangePrefs,
            },
          },
          topMatch: storedMatches.length > 0 ? {
            matchId: storedMatches[0]?.id,
            appleId: matchesToStore[0] && apples.find(
              (a) =>
                JSON.stringify(a.attributes) === JSON.stringify(matchesToStore[0].fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(matchesToStore[0].fruit.preferences)
            )?.id,
            score: matchesToStore[0].score,
            announcement: topMatchAnnouncement,
          } : null,
          storedMatches: storedMatches.length,
          message: storedMatches.length === 0
            ? `No matches found - no apple candidates available.`
            : `Stored ${storedMatches.length} match(es) for observability.`,
          allMatches: matches.map((m, index) => ({
            rank: index + 1,
            score: m.score,
            appleId: apples.find(
              (a) =>
                JSON.stringify(a.attributes) === JSON.stringify(m.fruit.attributes) &&
                JSON.stringify(a.preferences) === JSON.stringify(m.fruit.preferences)
            )?.id,
          })),
          totalCandidates: apples.length,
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

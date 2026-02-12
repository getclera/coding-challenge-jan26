import "@supabase/functions-js/edge-runtime.d.ts";
import { generateApple, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
import { getDb } from "../_shared/db.ts";
import { findTopMatches } from "../_shared/matching.ts";
import { generateMatchNarrative } from "../_shared/llm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apple = generateApple();
    const appleAttrs = communicateAttributes(apple);
    const applePrefs = communicatePreferences(apple);

    const db = await getDb();
    const [stored] = await db.create("fruits", {
      type: "apple",
      attributes: apple.attributes,
      preferences: apple.preferences,
    });

    const appleWithId = { ...apple, id: stored.id };
    const matches = await findTopMatches(db, appleWithId, 5);
    const topMatch = matches[0] || null;

    const narrative = await generateMatchNarrative(
      appleWithId,
      { attributes: appleAttrs, preferences: applePrefs },
      topMatch
    );

    if (topMatch) {
      await db.create("matches", {
        newFruitId: stored.id,
        matchedFruitId: topMatch.candidate.id,
        newToMatchedScore: topMatch.newToMatchedScore.score,
        matchedToNewScore: topMatch.matchedToNewScore.score,
        mutualScore: topMatch.mutualScore,
        createdAt: new Date().toISOString(),
        conversationData: {
          messages: [
            { role: "fruit", content: appleAttrs },
            { role: "fruit", content: applePrefs },
            { role: "matchmaker", content: narrative },
          ],
        },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      conversation: {
        id: stored.id,
        fruitType: "apple",
        messages: [
          { role: "fruit", speaker: "New Apple", content: appleAttrs },
          { role: "fruit", speaker: "New Apple", content: applePrefs },
          { role: "system", speaker: "System", content: "Finding matches..." },
          { role: "matchmaker", speaker: "Matchmaker", content: narrative },
        ],
        topMatch: topMatch ? {
          fruitId: topMatch.candidate.id,
          type: topMatch.candidate.type,
          mutualScore: topMatch.mutualScore,
        } : null,
      },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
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

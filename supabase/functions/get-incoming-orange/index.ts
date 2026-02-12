import "@supabase/functions-js/edge-runtime.d.ts";
import { generateOrange, communicateAttributes, communicatePreferences } from "../_shared/generateFruit.ts";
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
    const orange = generateOrange();
    const orangeAttrs = communicateAttributes(orange);
    const orangePrefs = communicatePreferences(orange);

    const db = await getDb();
    const [stored] = await db.create("fruits", {
      type: "orange",
      attributes: orange.attributes,
      preferences: orange.preferences,
    });

    const orangeWithId = { ...orange, id: stored.id };
    const matches = await findTopMatches(db, orangeWithId, 5);
    const topMatch = matches[0] || null;

    const narrative = await generateMatchNarrative(
      orangeWithId,
      { attributes: orangeAttrs, preferences: orangePrefs },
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
            { role: "fruit", content: orangeAttrs },
            { role: "fruit", content: orangePrefs },
            { role: "matchmaker", content: narrative },
          ],
        },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      conversation: {
        id: stored.id,
        fruitType: "orange",
        messages: [
          { role: "fruit", speaker: "New Orange", content: orangeAttrs },
          { role: "fruit", speaker: "New Orange", content: orangePrefs },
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

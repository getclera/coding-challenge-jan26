/**
 * Get Incoming Orange Edge Function
 *
 * Complete flow:
 * 1. Generate a random orange with attributes and preferences
 * 2. Capture natural language communication
 * 3. Parse communication via LLM into structured data
 * 4. Store in SurrealDB
 * 5. Match against apples in the database
 * 6. Generate consultant response via LLM
 * 7. Update metrics
 *
 * GET /get-incoming-orange - Generates a new orange and finds matches
 */

import {
  communicateAttributes,
  communicatePreferences,
  generateOrange,
} from "../_shared/generateFruit.ts";
import {
  closeDb,
  createMatch,
  createOrange,
  type FruitRecord,
  getAllApples,
  updateMetrics,
} from "../_shared/surrealdb.ts";
import {findBestMatches} from "../_shared/matching.ts";
import {
  generateConsultantResponse,
  generateFallbackResponse,
  parseFruitCommunication,
} from "../_shared/llm.ts";

// CORS headers
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

// Number of top matches to return
const TOP_K_MATCHES = 5;

interface MatchResponse {
  candidateId: string;
  attributes: FruitRecord["attributes"];
  scoreToCandidate: number;
  scoreToSeeker: number;
  mutualScore: number;
  totalViolations: number;
}

interface ApiResponse {
  success: boolean;
  fruit: {
    id: string;
    type: "orange";
    attributes: FruitRecord["attributes"];
    preferences: FruitRecord["preferences"];
    rawCommunication: {
      attributesText: string;
      preferencesText: string;
    };
  };
  matches: MatchResponse[];
  consultantResponse: string;
  responseTimeMs: number;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {headers: corsHeaders});
  }

  if (req.method !== "GET") {
    return new Response(
        JSON.stringify({error: "Method not allowed"}),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 405}
    );
  }

  const startTime = Date.now();

  try {
    // Step 1: Generate a random orange
    const generatedOrange = generateOrange();

    // Step 2: Capture natural language communication
    const attributesText = communicateAttributes(generatedOrange);
    const preferencesText = communicatePreferences(generatedOrange);

    console.log("Generated orange communication:");
    console.log("Attributes:", attributesText);
    console.log("Preferences:", preferencesText);

    // Step 3: Parse communication via LLM
    let parsedData;
    try {
      parsedData = await parseFruitCommunication(attributesText, preferencesText);
      console.log("Parsed data:", JSON.stringify(parsedData, null, 2));
    } catch (llmError) {
      console.error("LLM parsing failed, using generated data:", llmError);
      // Fallback to using the generated data directly
      parsedData = {
        attributes: generatedOrange.attributes,
        preferences: generatedOrange.preferences,
      };
    }

    // Step 4: Store in SurrealDB
    const orangeRecord = await createOrange({
      attributes: parsedData.attributes,
      preferences: parsedData.preferences,
      raw_communication: {
        attributes_text: attributesText,
        preferences_text: preferencesText,
      },
    });

    console.log("Created orange record:", orangeRecord.id);

    // Step 5: Match against apples
    const apples = await getAllApples();
    console.log(`Found ${apples.length} apples to match against`);

    const seekerRecord: FruitRecord = {
      id: orangeRecord.id,
      attributes: parsedData.attributes,
      preferences: parsedData.preferences,
    };

    const bestMatches = findBestMatches(seekerRecord, apples, TOP_K_MATCHES);
    console.log(`Found ${bestMatches.length} best matches`);

    // Save matches to database
    for (const match of bestMatches) {
      await createMatch({
        apple: match.candidateId,
        orange: orangeRecord.id!,
        score_apple_to_orange: match.scoreToSeeker,
        score_orange_to_apple: match.scoreToCandidate,
        mutual_score: match.mutualScore,
        violations: match.totalViolations,
        response_time_ms: 0, // Will update at the end
      });
    }

    // Step 6: Generate consultant response
    let consultantResponse: string;
    try {
      consultantResponse = await generateConsultantResponse(
          "orange",
          attributesText,
          preferencesText,
          bestMatches
      );
    } catch (llmError) {
      console.error("LLM consultant response failed:", llmError);
      consultantResponse = generateFallbackResponse("orange", bestMatches);
    }

    // Step 7: Update metrics
    const responseTimeMs = Date.now() - startTime;
    const topMatchScore = bestMatches.length > 0 ? bestMatches[0].mutualScore : 0;
    const topMatchViolations = bestMatches.length > 0 ? bestMatches[0].totalViolations : 0;

    try {
      await updateMetrics("oranges", topMatchScore, responseTimeMs, topMatchViolations);
    } catch (metricsError) {
      console.error("Failed to update metrics:", metricsError);
    }

    await closeDb();

    // Format response
    const response: ApiResponse = {
      success: true,
      fruit: {
        id: orangeRecord.id!,
        type: "orange",
        attributes: parsedData.attributes,
        preferences: parsedData.preferences,
        rawCommunication: {
          attributesText,
          preferencesText,
        },
      },
      matches: bestMatches.map((match) => ({
        candidateId: match.candidateId,
        attributes: match.candidate.attributes,
        scoreToCandidate: match.scoreToCandidate,
        scoreToSeeker: match.scoreToSeeker,
        mutualScore: match.mutualScore,
        totalViolations: match.totalViolations,
      })),
      consultantResponse,
      responseTimeMs,
    };

    return new Response(JSON.stringify(response), {
      headers: {...corsHeaders, "Content-Type": "application/json"},
    });

  } catch (error) {
    await closeDb();
    console.error("Error in get-incoming-orange:", error);
    return new Response(
        JSON.stringify({
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        {headers: {...corsHeaders, "Content-Type": "application/json"}, status: 500}
    );
  }
});

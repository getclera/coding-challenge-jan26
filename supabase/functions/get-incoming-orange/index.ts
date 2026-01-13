/**
 * Get Incoming Orange Edge Function
 *
 * Complete flow:
 * 1. Generate a random orange with attributes and preferences
 * 2. Capture natural language communication
 * 3. Parse communication via LLM into structured data
 * 4. Store in SurrealDB
 * 5. Match against apples in the database
 * 6. Generate consultant response via LLM (streamed)
 * 7. Update metrics
 *
 * GET /get-incoming-orange - Generates a new orange and finds matches
 *
 * Response is streamed using Server-Sent Events (SSE):
 * - First event: "fruit" - contains fruit data and matches
 * - Subsequent events: "consultant_chunk" - streaming consultant response
 * - Final event: "done" - signals completion with response time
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
  generateConsultantResponseStreaming,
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

  // Create a readable stream for SSE
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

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

        // Update metrics immediately after matching (Step 7 moved up for real-time updates)
        const calculationTimeMs = Date.now() - startTime;
        const topMatchScore = bestMatches.length > 0 ? bestMatches[0].mutualScore : 0;
        const topMatchViolations = bestMatches.length > 0 ? bestMatches[0].totalViolations : 0;

        try {
          await updateMetrics("oranges", topMatchScore, calculationTimeMs, topMatchViolations);
        } catch (metricsError) {
          console.error("Failed to update metrics:", metricsError);
        }

        // Save matches to database
        for (const match of bestMatches) {
          await createMatch({
            apple: match.candidateId,
            orange: orangeRecord.id!,
            score_apple_to_orange: match.scoreToSeeker,
            score_orange_to_apple: match.scoreToCandidate,
            mutual_score: match.mutualScore,
            violations: match.totalViolations,
            response_time_ms: 0,
          });
        }

        // Send fruit data and matches immediately
        const matchResponses: MatchResponse[] = bestMatches.map((match) => ({
          candidateId: match.candidateId,
          attributes: match.candidate.attributes,
          scoreToCandidate: match.scoreToCandidate,
          scoreToSeeker: match.scoreToSeeker,
          mutualScore: match.mutualScore,
          totalViolations: match.totalViolations,
        }));

        sendEvent("fruit", {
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
          matches: matchResponses,
        });

        // Step 6: Generate consultant response with streaming
        let fullConsultantResponse = "";
        try {
          const stream = await generateConsultantResponseStreaming(
              "orange",
              attributesText,
              preferencesText,
              bestMatches
          );

          for await (const chunk of stream) {
            if (chunk) {
              fullConsultantResponse += chunk;
              sendEvent("consultant_chunk", {chunk});
            }
          }
        } catch (llmError) {
          console.error("LLM consultant response failed:", llmError);
          fullConsultantResponse = generateFallbackResponse("orange", bestMatches);
          sendEvent("consultant_chunk", {chunk: fullConsultantResponse});
        }

        await closeDb();

        // Send completion event
        const totalResponseTimeMs = Date.now() - startTime;
        sendEvent("done", {responseTimeMs: totalResponseTimeMs});
        controller.close();

      } catch (error) {
        await closeDb();
        console.error("Error in get-incoming-orange:", error);
        sendEvent("error", {
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
});

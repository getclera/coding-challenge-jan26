import {
  generateFruit,
  communicateAttributes,
  communicatePreferences,
  type FruitType,
} from "./generateFruit.ts";
import { surrealQuery } from "./db.ts";
import { rankCandidates, type FruitRecord } from "./scoring.ts";
import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";

interface StoredFruit extends FruitRecord {
  communication: { attributes: string; preferences: string };
}

export function handleIncomingFruit(
  type: FruitType,
  corsHeaders: Record<string, string>
): Response {
  const otherType = type === "apple" ? "orange" : "apple";

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      function sendEvent(event: string, data: unknown) {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      }

      try {
        const fruit = generateFruit(type);
        const attrText = communicateAttributes(fruit);
        const prefText = communicatePreferences(fruit);

        sendEvent("fruit_created", {
          fruit,
          communication: { attributes: attrText, preferences: prefText },
        });

        const record = {
          attributes: fruit.attributes,
          preferences: fruit.preferences,
          communication: { attributes: attrText, preferences: prefText },
          messages: [
            {
              role: "user",
              content: `${attrText}\n\n${prefText}`,
              timestamp: new Date().toISOString(),
            },
          ],
          createdAt: new Date().toISOString(),
        };

        const createResult = await surrealQuery(
          `CREATE ${type} CONTENT ${JSON.stringify(record)}`
        );
        const created = (createResult[0].result as StoredFruit[])[0];
        const seekerId = created.id;

        const candidatesResult = await surrealQuery(
          `SELECT * FROM ${otherType}`
        );
        const candidates = candidatesResult[0].result as StoredFruit[];

        if (candidates.length === 0) {
          sendEvent("no_matches", { message: "No candidates available yet" });
          controller.close();
          return;
        }

        const topMatches = rankCandidates(fruit, candidates, 3);

        const relateStatements = topMatches
          .map(
            (match, i) =>
              `RELATE ${seekerId}->matched_with->${match.id} SET seekerToCandidate = ${match.seekerToCandidate}, candidateToSeeker = ${match.candidateToSeeker}, mutualScore = ${match.mutualScore}, rank = ${i + 1}, createdAt = time::now()`
          )
          .join(";\n");
        await surrealQuery(relateStatements + ";");

        const enrichedMatches = topMatches.map((match) => {
          const candidate = candidates.find((c) => c.id === match.id);
          return { ...match, communication: candidate?.communication };
        });

        sendEvent("matches_found", { seekerId, matches: enrichedMatches });

        const matchDescriptions = enrichedMatches
          .map(
            (m, i) =>
              `Match ${i + 1} (${m.id}, Mutual Score: ${(m.mutualScore * 100).toFixed(1)}%):\n${m.communication?.attributes}\n${m.communication?.preferences}`
          )
          .join("\n\n");

        const result = streamText({
          model: openai("gpt-4o-mini"),
          prompt: `You are a friendly matchmaking assistant for a fruit dating system. A new ${type} has arrived and you've found their top ${topMatches.length} matches.

The ${type} described themselves:
${attrText}

What they're looking for:
${prefText}

Top matches found:
${matchDescriptions}

Write a warm, engaging response (2-3 short paragraphs) to the ${type} about their matches. Reference specific compatibility points and scores. Be playful and encouraging.`,
        });

        let fullResponse = "";
        for await (const chunk of result.textStream) {
          fullResponse += chunk;
          sendEvent("llm_token", { token: chunk });
        }

        await surrealQuery(
          `UPDATE ${seekerId} SET messages += ${JSON.stringify({
            role: "assistant",
            content: fullResponse,
            timestamp: new Date().toISOString(),
          })}`
        );

        sendEvent("done", { seekerId });
      } catch (error) {
        sendEvent("error", {
          message: error instanceof Error ? error.message : "Unknown error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}

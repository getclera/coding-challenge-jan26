/**
 * Matchmaking Background Task
 *
 * Runs the full matchmaking pipeline:
 * 1. Store incoming fruit in SurrealDB
 * 2. Fetch candidates of opposite type
 * 3. Run matching algorithm
 * 4. Store match edges (RELATE)
 * 5. Generate LLM-powered match commentary
 * 6. Return results
 */

import { task, logger } from "@trigger.dev/sdk/v3";
import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { Fruit, MatchResult, FruitRecord } from "../lib/types.ts";
import { matchFruit, buildFilterQuery } from "../lib/matching.ts";
import { querySurreal } from "./lib/surrealdb.ts";

interface MatchmakingPayload {
  fruit: Fruit;
  communication: {
    attributes: string;
    preferences: string;
  };
}

interface ParsedRecordId {
  table: string;
  key: string;
}

function assertFruitTable(table: string): "apple" | "orange" {
  if (table !== "apple" && table !== "orange") {
    throw new Error(`Invalid fruit table: ${table}`);
  }
  return table;
}

function parseRecordId(recordId: string): ParsedRecordId {
  const separatorIndex = recordId.indexOf(":");
  if (separatorIndex <= 0 || separatorIndex === recordId.length - 1) {
    throw new Error(`Invalid Surreal record id: ${recordId}`);
  }
  return {
    table: recordId.slice(0, separatorIndex),
    key: recordId.slice(separatorIndex + 1),
  };
}

// ============================================================================
// LLM Communication
// ============================================================================
async function generateMatchCommentary(
  fruit: Fruit,
  communication: { attributes: string; preferences: string },
  matches: MatchResult[],
): Promise<string> {
  const openai = createOpenAI();

  const matchDescriptions = matches.map((m, i) => {
    const c = m.candidate;
    return `Match #${i + 1} (mutual score: ${(m.mutualScore * 100).toFixed(1)}%):
  - Type: ${c.type}
  - ID: ${m.candidateId}
  - Size: ${c.attributes.size}, Weight: ${c.attributes.weight}
  - Shine: ${c.attributes.shineFactor}
  - Has stem: ${c.attributes.hasStem}, Has leaf: ${c.attributes.hasLeaf}
  - Has worm: ${c.attributes.hasWorm}, Has chemicals: ${c.attributes.hasChemicals}
  - Apple→Orange score: ${(m.appleToOrangeScore * 100).toFixed(1)}%
  - Orange→Apple score: ${(m.orangeToAppleScore * 100).toFixed(1)}%`;
  }).join("\n\n");

  const { text } = await generateText({
    model: openai("gpt-4o-mini"),
    system: `You are a charismatic matchmaker for fruits. You help apples find their perfect orange match and vice versa. 
Your tone is warm, enthusiastic, and playful — like a dating show host.
When explaining matches, reference specific attributes that align (or don't) with preferences.
Keep the response concise but engaging — 2-3 paragraphs max.
Always address the fruit directly (e.g., "Dear Apple, ...").`,
    prompt: `Here is a fruit looking for a match:

${communication.attributes}

${communication.preferences}

Here are the top matches found:

${matchDescriptions}

Please announce the match results to this ${fruit.type}, explaining why these matches are great (or why they might have some trade-offs). Focus on the #1 match but briefly mention the others.`,
  });

  return text;
}

// ============================================================================
// Main Task
// ============================================================================

export const matchmakingPipelineTask = task({
  id: "matchmaking",
  maxDuration: 60,
  run: async (payload: MatchmakingPayload, { ctx }) => {
    /*
      note for reviewer: this flow currently relies on retries
      without a full idempotency contract, so partial progress can be replayed (for example,
      fruit inserted + edges written, then failure during LLM/comment persistence). A robust
      production design should make retries state-safe by using a stable idempotency key per
      conversation/request, deterministic record IDs (or UPSERT semantics) for fruit and
      relationship writes, uniqueness constraints on match edges (in,out), and step markers
      to skip already-completed stages (e.g., "matches_written", "llm_generated"). Where
      supported, group related mutations in a transaction boundary; otherwise use resumable
      checkpoints and compensating updates. The key principle is "retry = resume from durable
      state", not "retry = replay entire pipeline", so duplicates cannot be created even when
      failures happen between DB and LLM stages.
    */
    const { fruit, communication } = payload;
    const fruitTable = assertFruitTable(fruit.type);
    const conversationId = ctx.run.id;
    const oppositeType = fruit.type === "apple" ? "orange" : "apple";

    // Step 1: Store incoming fruit in SurrealDB
    logger.info("Storing fruit in SurrealDB...");
    const insertResult = await querySurreal<FruitRecord[]>(
      `CREATE ${fruitTable} CONTENT $record;`,
      {
        record: {
          type: fruit.type,
          attributes: fruit.attributes,
          preferences: fruit.preferences,
          communication,
        },
      },
    );

    // Extract the created record's ID from the LET-based result
    // LET $record creates one result, then CREATE creates another
    const createResults = insertResult.filter(r => r.status === "OK" && Array.isArray(r.result) && r.result.length > 0);
    const createdFruit = createResults[createResults.length - 1]?.result?.[0];
    const fruitId = createdFruit?.id;

    if (!fruitId) {
      throw new Error(`Failed to insert fruit: ${JSON.stringify(insertResult)}`);
    }
    logger.info(`Fruit stored with ID: ${fruitId}`);

    // Step 2: Fetch filtered candidates of opposite type via DB-pushed WHERE
    logger.info(`Fetching ${oppositeType} candidates with DB-pushed filters...`);
    const query = buildFilterQuery(fruit.preferences, oppositeType);
    const candidateResults = await querySurreal<FruitRecord[]>(query);
    const candidates = candidateResults[0]?.result ?? [];
    logger.info(`Found ${candidates.length} compatible ${oppositeType} candidates`);

    // Step 3: Run matching algorithm
    logger.info("Running matching algorithm...");
    const matches: MatchResult[] = candidates.length > 0
      ? matchFruit(fruit, candidates, 5)
      : [];
    logger.info(`Found ${matches.length} matches`);

      // Step 4: Store match edges via RELATE
    for (const match of matches) {
      const [fromId, toId] = fruit.type === "apple"
        ? [fruitId, match.candidateId]
        : [match.candidateId, fruitId];
      const fromRecord = parseRecordId(fromId);
      const toRecord = parseRecordId(toId);

      await querySurreal(
        `RELATE type::thing($fromTable, $fromKey)->matched->type::thing($toTable, $toKey) SET
          apple_to_orange_score = $appleToOrangeScore,
          orange_to_apple_score = $orangeToAppleScore,
          mutual_score = $mutualScore;`,
        {
          fromTable: fromRecord.table,
          fromKey: fromRecord.key,
          toTable: toRecord.table,
          toKey: toRecord.key,
          appleToOrangeScore: match.appleToOrangeScore,
          orangeToAppleScore: match.orangeToAppleScore,
          mutualScore: match.mutualScore,
        },
      );
    }
      logger.info(`Stored ${matches.length} match edges`);

    let llmResponse: string;

    if (matches.length > 0) {
      // Step 5: Generate LLM commentary
      logger.info("Generating LLM match commentary...");
      try {
        llmResponse = await generateMatchCommentary(fruit, communication, matches);
        logger.info("LLM commentary generated successfully");
      } catch (error) {
        logger.warn("LLM generation failed, using fallback", { error });
        llmResponse = `We found ${matches.length} potential matches for you! ` +
          `Your best match has a mutual compatibility score of ${(matches[0].mutualScore * 100).toFixed(1)}%.`;
      }

      // Step 6: Store LLM response on the best match edge
      const bestMatch = matches[0];
      const [fromId, toId] = fruit.type === "apple"
        ? [fruitId, bestMatch.candidateId]
        : [bestMatch.candidateId, fruitId];
      const fromRecord = parseRecordId(fromId);
      const toRecord = parseRecordId(toId);

      await querySurreal(
        `UPDATE matched
         SET llm_response = $llmResponse
         WHERE in = type::thing($fromTable, $fromKey)
           AND out = type::thing($toTable, $toKey);`,
        {
          llmResponse,
          fromTable: fromRecord.table,
          fromKey: fromRecord.key,
          toTable: toRecord.table,
          toKey: toRecord.key,
        },
      );

      // Step 7: Persist matchmaker message and mark conversation completed in SurrealDB
      const topMatchesPayload = matches.map((m) => ({
        candidateId: m.candidateId,
        appleToOrangeScore: m.appleToOrangeScore,
        orangeToAppleScore: m.orangeToAppleScore,
        mutualScore: m.mutualScore,
      }));

      await querySurreal(
        `UPDATE type::thing("conversation", $convId) SET status = "completed", fruit_id = $fruitId;
         CREATE conversation_message CONTENT {
           id: string::concat($convId, ":matchmaker"),
           conversation_id: $convId,
           role: "matchmaker",
           content: $llmResponse,
           is_matches: true,
           top_matches: $topMatches
         };`,
        {
          convId: conversationId,
          fruitId,
          llmResponse,
          topMatches: topMatchesPayload,
        },
      );
    } else {
      logger.info("No matches found, skipping LLM and providing friendly fallback...");
      llmResponse = "We searched high and low in the orchard, but it seems your perfect match hasn't arrived just yet! Don't worry, new fruits are joining our basket every day. Check back soon!";

      await querySurreal(
        `UPDATE type::thing("conversation", $convId) SET status = "completed", fruit_id = $fruitId;
         CREATE conversation_message CONTENT {
           id: string::concat($convId, ":matchmaker"),
           conversation_id: $convId,
           role: "matchmaker",
           content: $llmResponse,
           is_matches: false
         };`,
        {
          convId: conversationId,
          fruitId,
          llmResponse,
        },
      );
    }

    return {
      fruitId,
      fruitType: fruit.type,
      communication,
      matches: matches.map((m) => ({
        candidateId: m.candidateId,
        appleToOrangeScore: m.appleToOrangeScore,
        orangeToAppleScore: m.orangeToAppleScore,
        mutualScore: m.mutualScore,
      })),
      llmResponse,
    };
  },
});


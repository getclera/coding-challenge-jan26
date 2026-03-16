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

// ============================================================================
// Types
// ============================================================================

interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: string | null;
  hasChemicals: boolean | null;
}

interface NumberRange {
  min?: number;
  max?: number;
}

interface FruitPreferences {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: string | string[];
  hasChemicals?: boolean;
}

interface Fruit {
  type: "apple" | "orange";
  attributes: FruitAttributes;
  preferences: FruitPreferences;
}

interface MatchmakingPayload {
  fruit: Fruit;
  communication: {
    attributes: string;
    preferences: string;
  };
}

interface DimensionScore {
  dimension: string;
  score: number;
  weight: number;
}

interface MatchResult {
  candidateId: string;
  candidate: Fruit;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  dimensionScores: {
    fruitToCandidate: DimensionScore[];
    candidateToFruit: DimensionScore[];
  };
}

interface FruitRecord extends Fruit {
  id: string;
}

// ============================================================================
// SurrealDB Client (inline for Node.js runtime)
// ============================================================================

const SURREAL_URL = process.env.SURREAL_URL ?? "http://localhost:8000";
const SURREAL_USER = process.env.SURREAL_USER ?? "root";
const SURREAL_PASS = process.env.SURREAL_PASS ?? "root";
const SURREAL_NS = process.env.SURREAL_NS ?? "matchmaking";
const SURREAL_DB = process.env.SURREAL_DB ?? "main";

async function querySurreal<T = unknown>(
  sql: string,
  vars?: Record<string, unknown>,
): Promise<Array<{ result: T; status: string; time: string }>> {
  const credentials = Buffer.from(`${SURREAL_USER}:${SURREAL_PASS}`).toString("base64");

  const headers: Record<string, string> = {
    "Accept": "application/json",
    "Authorization": `Basic ${credentials}`,
    "surreal-ns": SURREAL_NS,
    "surreal-db": SURREAL_DB,
  };

  let body: string;
  if (vars && Object.keys(vars).length > 0) {
    const letStatements = Object.entries(vars)
      .map(([key, value]) => `LET $${key} = ${JSON.stringify(value)};`)
      .join("\n");
    body = `${letStatements}\n${sql}`;
  } else {
    body = sql;
  }

  const response = await fetch(`${SURREAL_URL}/sql`, {
    method: "POST",
    headers,
    body,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`SurrealDB query failed (${response.status}): ${errorText}`);
  }

  return (await response.json()) as Array<{ result: T; status: string; time: string }>;
}

// ============================================================================
// Matching Algorithm (inline for Node.js runtime)
// ============================================================================

const WEIGHTS: Record<string, number> = {
  size: 0.20,
  weight: 0.15,
  shineFactor: 0.15,
  hasWorm: 0.20,
  hasChemicals: 0.15,
  hasStem: 0.08,
  hasLeaf: 0.07,
};

const SHINE_ORDER = ["dull", "neutral", "shiny", "extraShiny"];

function scoreRange(pref: NumberRange | undefined, value: number | null): number {
  if (!pref || (pref.min === undefined && pref.max === undefined)) return 1.0;
  if (value === null) return 0.5;
  const min = pref.min ?? -Infinity;
  const max = pref.max ?? Infinity;
  if (value >= min && value <= max) return 1.0;
  const rangeWidth = (pref.max !== undefined && pref.min !== undefined)
    ? pref.max - pref.min : 4.0;
  const decayMargin = Math.max(rangeWidth, 2.0);
  if (value < min) return Math.max(0, 1.0 - (min - value) / decayMargin);
  return Math.max(0, 1.0 - (value - max) / decayMargin);
}

function scoreBoolean(pref: boolean | undefined, value: boolean | null): number {
  if (pref === undefined) return 1.0;
  if (value === null) return 0.5;
  return pref === value ? 1.0 : 0.0;
}

function scoreEnum(pref: string | string[] | undefined, value: string | null): number {
  if (pref === undefined) return 1.0;
  if (value === null) return 0.5;
  const prefArray = Array.isArray(pref) ? pref : [pref];
  if (prefArray.includes(value)) return 1.0;
  const valueIndex = SHINE_ORDER.indexOf(value);
  for (const p of prefArray) {
    const prefIndex = SHINE_ORDER.indexOf(p);
    if (Math.abs(valueIndex - prefIndex) === 1) return 0.5;
  }
  return 0.0;
}

function filterCandidates(preferences: FruitPreferences, candidates: FruitRecord[]): FruitRecord[] {
  return candidates.filter((candidate) => {
    const attrs = candidate.attributes;
    const checks = [
      { pref: preferences.hasWorm, attr: attrs.hasWorm },
      { pref: preferences.hasChemicals, attr: attrs.hasChemicals },
      { pref: preferences.hasStem, attr: attrs.hasStem },
      { pref: preferences.hasLeaf, attr: attrs.hasLeaf },
    ];
    for (const { pref, attr } of checks) {
      if (pref !== undefined && attr !== null && pref !== attr) return false;
    }
    return true;
  });
}

function computeDirectionalScore(
  preferences: FruitPreferences,
  candidateAttrs: FruitAttributes,
): { score: number; dimensions: DimensionScore[] } {
  const dimensions: DimensionScore[] = [
    { dimension: "size", score: scoreRange(preferences.size, candidateAttrs.size), weight: WEIGHTS.size },
    { dimension: "weight", score: scoreRange(preferences.weight, candidateAttrs.weight), weight: WEIGHTS.weight },
    { dimension: "shineFactor", score: scoreEnum(preferences.shineFactor, candidateAttrs.shineFactor), weight: WEIGHTS.shineFactor },
    { dimension: "hasWorm", score: scoreBoolean(preferences.hasWorm, candidateAttrs.hasWorm), weight: WEIGHTS.hasWorm },
    { dimension: "hasChemicals", score: scoreBoolean(preferences.hasChemicals, candidateAttrs.hasChemicals), weight: WEIGHTS.hasChemicals },
    { dimension: "hasStem", score: scoreBoolean(preferences.hasStem, candidateAttrs.hasStem), weight: WEIGHTS.hasStem },
    { dimension: "hasLeaf", score: scoreBoolean(preferences.hasLeaf, candidateAttrs.hasLeaf), weight: WEIGHTS.hasLeaf },
  ];
  const score = dimensions.reduce((sum, d) => sum + d.score * d.weight, 0);
  return { score, dimensions };
}

function harmonicMean(a: number, b: number): number {
  if (a + b === 0) return 0;
  return (2 * a * b) / (a + b);
}

function matchFruitAlgo(fruit: Fruit, candidates: FruitRecord[], topK = 5): MatchResult[] {
  const filtered = filterCandidates(fruit.preferences, candidates);
  const scored: MatchResult[] = filtered.map((candidate) => {
    const f2c = computeDirectionalScore(fruit.preferences, candidate.attributes);
    const c2f = computeDirectionalScore(candidate.preferences, fruit.attributes);
    const isApple = fruit.type === "apple";
    return {
      candidateId: candidate.id,
      candidate,
      appleToOrangeScore: isApple ? f2c.score : c2f.score,
      orangeToAppleScore: isApple ? c2f.score : f2c.score,
      mutualScore: harmonicMean(f2c.score, c2f.score),
      dimensionScores: {
        fruitToCandidate: f2c.dimensions,
        candidateToFruit: c2f.dimensions,
      },
    };
  });
  scored.sort((a, b) => b.mutualScore - a.mutualScore);
  return scored.slice(0, topK);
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

export const matchmakingTask = task({
  id: "matchmaking",
  maxDuration: 60,
  run: async (payload: MatchmakingPayload) => {
    const { fruit, communication } = payload;
    const oppositeType = fruit.type === "apple" ? "orange" : "apple";

    // Step 1: Store incoming fruit in SurrealDB
    logger.info("Storing fruit in SurrealDB...");
    const insertResult = await querySurreal<FruitRecord[]>(
      `CREATE ${fruit.type} CONTENT $record;`,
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

    // Step 2: Fetch all candidates of opposite type
    logger.info(`Fetching ${oppositeType} candidates...`);
    const candidateResults = await querySurreal<FruitRecord[]>(
      `SELECT * FROM ${oppositeType};`,
    );
    const candidates = candidateResults[0]?.result ?? [];
    logger.info(`Found ${candidates.length} ${oppositeType} candidates`);

    // Step 3: Run matching algorithm
    logger.info("Running matching algorithm...");
    const matches = matchFruitAlgo(fruit, candidates);
    logger.info(`Found ${matches.length} matches`);

    // Step 4: Store match edges via RELATE
    for (const match of matches) {
      const [fromId, toId] = fruit.type === "apple"
        ? [fruitId, match.candidateId]
        : [match.candidateId, fruitId];

      // Inline record IDs directly — LET vars serialize as strings, not record refs
      await querySurreal(
        `RELATE ${fromId}->matched->${toId} SET
          apple_to_orange_score = ${match.appleToOrangeScore},
          orange_to_apple_score = ${match.orangeToAppleScore},
          mutual_score = ${match.mutualScore};`,
      );
    }
    logger.info(`Stored ${matches.length} match edges`);

    // Step 5: Generate LLM commentary
    logger.info("Generating LLM match commentary...");
    let llmResponse: string;
    try {
      llmResponse = await generateMatchCommentary(fruit, communication, matches);
      logger.info("LLM commentary generated successfully");
    } catch (error) {
      logger.warn("LLM generation failed, using fallback", { error });
      llmResponse = `We found ${matches.length} potential matches for you! ` +
        `Your best match has a mutual compatibility score of ${matches[0] ? (matches[0].mutualScore * 100).toFixed(1) : 0}%.`;
    }

    // Step 6: Store LLM response on the best match edge
    if (matches.length > 0) {
      const bestMatch = matches[0];
      const [fromId, toId] = fruit.type === "apple"
        ? [fruitId, bestMatch.candidateId]
        : [bestMatch.candidateId, fruitId];

      // Escape the LLM response for safe inline embedding
      const escapedResponse = llmResponse.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n");
      await querySurreal(
        `UPDATE matched SET llm_response = '${escapedResponse}' WHERE in = ${fromId} AND out = ${toId};`,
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

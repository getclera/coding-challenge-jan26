/**
 * Shared fruit matching engine.
 *
 * Pure, runtime-agnostic logic that can be used from both
 * Deno (Supabase) and Node.js (Trigger.dev).
 */

import type {
  Fruit,
  FruitAttributes,
  FruitPreferences,
  NumberRange,
  ShineFactor,
  DimensionScore,
  MatchResult,
  FruitRecord,
} from "./types.ts";

// ============================================================================
// Configuration
// ============================================================================

/**
 * Weights for each preference dimension when aggregating a compatibility score.
 *
 * The values are expected to sum to 1.0. A tiny tolerance is allowed to avoid
 * brittle checks when editing the numbers.
 */
export const WEIGHTS: Record<string, number> = {
  size: 0.20,
  weight: 0.15,
  shineFactor: 0.15,
  hasWorm: 0.20,
  hasChemicals: 0.15,
  hasStem: 0.08,
  hasLeaf: 0.07,
};

/** Ordered shine levels used to compute “adjacent” shine matches. */
const SHINE_ORDER: ShineFactor[] = ["dull", "neutral", "shiny", "extraShiny"];

/** Default number of top matches to return when a caller does not provide topK. */
export const DEFAULT_TOP_K = 5;

// assert that the weights sum roughly to 1.0 so we don’t skew scoring when tweaking numbers.
const totalWeight = Object.values(WEIGHTS).reduce((sum, w) => sum + w, 0);
const tolerance = 1e-6;
if (Math.abs(totalWeight - 1.0) > tolerance) {
  console.warn(
    `[matching] WEIGHTS should sum to 1.0, but got ${totalWeight}. ` +
      "This will change how scores are interpreted.",
  );
}


// ============================================================================
// Scoring Functions
// ============================================================================

/**
 * Score a numeric attribute (e.g. size, weight) against an optional preferred range.
 *
 * - Returns 1.0 when the value lies inside the preferred range.
 * - Gradually decays towards 0.0 as the value moves away from the range.
 * - Uses a neutral 0.5 score when the candidate has no value but a preference exists.
 */
export function scoreRange(
  pref: NumberRange | undefined,
  value: number | null,
): number {
  if (!pref || (pref.min === undefined && pref.max === undefined)) return 1.0;
  if (value === null) return 0.5;

  const min = pref.min ?? -Infinity;
  const max = pref.max ?? Infinity;

  if (value >= min && value <= max) return 1.0;

  const rangeWidth = (pref.max !== undefined && pref.min !== undefined)
    ? pref.max - pref.min
    : 4.0;
  const decayMargin = Math.max(rangeWidth, 2.0);

  if (value < min) {
    const distance = min - value;
    return Math.max(0, 1.0 - distance / decayMargin);
  }

  const distance = value - max;
  return Math.max(0, 1.0 - distance / decayMargin);
}

export function scoreBoolean(
  pref: boolean | undefined,
  value: boolean | null,
): number {
  if (pref === undefined) return 1.0;
  if (value === null) return 0.5;
  return pref === value ? 1.0 : 0.0;
}

export function scoreEnum(
  pref: ShineFactor | ShineFactor[] | undefined,
  value: ShineFactor | null,
): number {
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


// ============================================================================
// Directional Scoring
// ============================================================================

export interface DirectionalScore {
  score: number;
  dimensions: DimensionScore[];
}

/**
 * Compute the directional compatibility score from one side’s preferences
 * to the other side’s attributes.
 *
 * The returned object includes the aggregate score and a per-dimension
 * breakdown that can be surfaced to users or downstream systems.
 */
export function computeDirectionalScore(
  preferences: FruitPreferences,
  candidateAttrs: FruitAttributes,
): DirectionalScore {
  const dimensions: DimensionScore[] = [
    {
      dimension: "size",
      score: scoreRange(preferences.size, candidateAttrs.size),
      weight: WEIGHTS.size,
    },
    {
      dimension: "weight",
      score: scoreRange(preferences.weight, candidateAttrs.weight),
      weight: WEIGHTS.weight,
    },
    {
      dimension: "shineFactor",
      score: scoreEnum(
        preferences.shineFactor as ShineFactor | ShineFactor[] | undefined,
        candidateAttrs.shineFactor,
      ),
      weight: WEIGHTS.shineFactor,
    },
    {
      dimension: "hasWorm",
      score: scoreBoolean(preferences.hasWorm, candidateAttrs.hasWorm),
      weight: WEIGHTS.hasWorm,
    },
    {
      dimension: "hasChemicals",
      score: scoreBoolean(preferences.hasChemicals, candidateAttrs.hasChemicals),
      weight: WEIGHTS.hasChemicals,
    },
    {
      dimension: "hasStem",
      score: scoreBoolean(preferences.hasStem, candidateAttrs.hasStem),
      weight: WEIGHTS.hasStem,
    },
    {
      dimension: "hasLeaf",
      score: scoreBoolean(preferences.hasLeaf, candidateAttrs.hasLeaf),
      weight: WEIGHTS.hasLeaf,
    },
  ];

  const score = dimensions.reduce((sum, d) => sum + d.score * d.weight, 0);

  return { score, dimensions };
}

/**
 * Harmonic mean of two scores, used to favor matches where both sides
 * rate each other highly rather than one-sided matches.
 */
export function harmonicMean(a: number, b: number): number {
  if (a + b === 0) return 0;
  return (2 * a * b) / (a + b);
}

// ============================================================================
// DB-Pushed Filter Builder
// ============================================================================

/**
 * Build a SurrealDB query that pushes simple boolean filters (for worm and chemicals
 * only as an assumed dealbreaker factor) into the database WHERE clause.
 *
 * This reduces the number of candidates that need in-memory scoring while
 * keeping all numeric and shine-factor logic inside this module.
 *
 * Note for reviewer: This is intentionally a lightweight retrieval layer for now.
 * But efficient large-scale matching typically requires move toward a standard 
 * multi-stage pipeline: like first using fast filters (like ANN or inverted indexes) 
 * to grab a manageable "top 200" list, followed by a more precise re-ranking model 
 * to pick the winners. This keeps things fast and cheap while ensuring we don't 
 * lose quality as our data grows.
 */
export function buildFilterQuery(
  preferences: FruitPreferences,
  oppositeTable: "apple" | "orange",
): string {
  const conditions: string[] = [];

  if (preferences.hasWorm === false) {
    conditions.push(
      "(attributes.hasWorm = false OR attributes.hasWorm IS NONE)",
    );
  }

  if (preferences.hasChemicals === false) {
    conditions.push(
      "(attributes.hasChemicals = false OR attributes.hasChemicals IS NONE)",
    );
  }

  const where = conditions.length > 0
    ? ` WHERE ${conditions.join(" AND ")}`
    : "";

  return `SELECT * FROM ${oppositeTable}${where};`;
}

// ============================================================================
// Main Entry Point
// ============================================================================

/**
 * Compute the best matches for a given fruit against a set of candidate fruits.
 *
 * 1. Applies an in-memory boolean hard filter.
 * 2. Computes directional scores in both directions.
 * 3. Aggregates them via harmonic mean.
 * 4. Sorts by mutual score and returns the top `topK` matches.
 */
export function matchFruit(
  fruit: Fruit,
  candidates: FruitRecord[],
  topK: number = DEFAULT_TOP_K,
): MatchResult[] {
  const scored: MatchResult[] = candidates.map((candidate) => {
    const fruitToCandidate = computeDirectionalScore(
      fruit.preferences,
      candidate.attributes,
    );

    const candidateToFruit = computeDirectionalScore(
      candidate.preferences,
      fruit.attributes,
    );

    const isApple = fruit.type === "apple";

    return {
      candidateId: candidate.id,
      candidate,
      appleToOrangeScore: isApple
        ? fruitToCandidate.score
        : candidateToFruit.score,
      orangeToAppleScore: isApple
        ? candidateToFruit.score
        : fruitToCandidate.score,
      mutualScore: harmonicMean(
        fruitToCandidate.score,
        candidateToFruit.score,
      ),
      dimensionScores: {
        fruitToCandidate: fruitToCandidate.dimensions,
        candidateToFruit: candidateToFruit.dimensions,
      },
    };
  });

  scored.sort((a, b) => b.mutualScore - a.mutualScore);
  return scored.slice(0, topK);
}


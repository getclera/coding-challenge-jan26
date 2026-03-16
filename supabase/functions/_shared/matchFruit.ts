/**
 * Fruit Matching Engine
 *
 * Pure function module that scores and ranks fruit matches based on
 * mutual preferences. No database dependencies — takes data in,
 * returns scored results.
 */

import type {
  Fruit,
  FruitAttributes,
  FruitPreferences,
  ShineFactor,
  NumberRange,
} from "./generateFruit.ts";

// ============================================================================
// Types
// ============================================================================

export interface DimensionScore {
  dimension: string;
  score: number;
  weight: number;
}

export interface MatchResult {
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

/** Candidate fruit with its SurrealDB record ID */
export interface FruitRecord extends Fruit {
  id: string;
}

// ============================================================================
// Configuration
// ============================================================================

/** Weights for each preference dimension — must sum to 1.0 */
export const WEIGHTS: Record<string, number> = {
  size: 0.20,
  weight: 0.15,
  shineFactor: 0.15,
  hasWorm: 0.20,
  hasChemicals: 0.15,
  hasStem: 0.08,
  hasLeaf: 0.07,
};

/** Ordered shine levels for adjacency scoring */
const SHINE_ORDER: ShineFactor[] = ["dull", "neutral", "shiny", "extraShiny"];

/** Number of top matches to return */
const TOP_K = 5;

// ============================================================================
// Scoring Functions
// ============================================================================

/**
 * Scores a numeric range preference against an attribute value.
 * Returns 1.0 if within range, with linear decay outside.
 *
 * @param pref - The preference range (min and/or max)
 * @param value - The candidate's attribute value (number or null)
 * @returns Score between 0.0 and 1.0
 */
export function scoreRange(
  pref: NumberRange | undefined,
  value: number | null,
): number {
  // No preference stated → neutral
  if (!pref || (pref.min === undefined && pref.max === undefined)) return 1.0;

  // Unknown attribute → benefit of the doubt
  if (value === null) return 0.5;

  const min = pref.min ?? -Infinity;
  const max = pref.max ?? Infinity;

  // Within range → perfect score
  if (value >= min && value <= max) return 1.0;

  // Calculate decay margin based on the range width
  // Use the range width as the decay distance, with a minimum of 2.0
  const rangeWidth = (pref.max !== undefined && pref.min !== undefined)
    ? pref.max - pref.min
    : 4.0; // default decay width when only min or max is given
  const decayMargin = Math.max(rangeWidth, 2.0);

  if (value < min) {
    const distance = min - value;
    return Math.max(0, 1.0 - distance / decayMargin);
  }

  // value > max
  const distance = value - max;
  return Math.max(0, 1.0 - distance / decayMargin);
}

/**
 * Scores a boolean preference against an attribute value.
 *
 * @param pref - The preferred boolean value
 * @param value - The candidate's attribute value (boolean or null)
 * @returns 1.0 if match, 0.0 if mismatch, 0.5 if null
 */
export function scoreBoolean(
  pref: boolean | undefined,
  value: boolean | null,
): number {
  if (pref === undefined) return 1.0; // no preference → neutral
  if (value === null) return 0.5;     // unknown → benefit of the doubt
  return pref === value ? 1.0 : 0.0;
}

/**
 * Scores a shine factor preference against an attribute value.
 * Supports both single value and array preferences.
 *
 * @param pref - Single ShineFactor or array of preferred values
 * @param value - The candidate's shine factor (or null)
 * @returns 1.0 exact match, 0.5 adjacent, 0.0 non-match
 */
export function scoreEnum(
  pref: ShineFactor | ShineFactor[] | undefined,
  value: ShineFactor | null,
): number {
  if (pref === undefined) return 1.0; // no preference → neutral
  if (value === null) return 0.5;     // unknown → benefit of the doubt

  const prefArray = Array.isArray(pref) ? pref : [pref];

  // Check for exact match
  if (prefArray.includes(value)) return 1.0;

  // Check for adjacency (one shine level away)
  const valueIndex = SHINE_ORDER.indexOf(value);
  for (const p of prefArray) {
    const prefIndex = SHINE_ORDER.indexOf(p);
    if (Math.abs(valueIndex - prefIndex) === 1) return 0.5;
  }

  return 0.0;
}

// ============================================================================
// Boolean Hard Filter
// ============================================================================

/**
 * Filters out candidates that fail boolean dealbreaker preferences.
 * A candidate is rejected if the fruit explicitly prefers false/true
 * and the candidate's attribute is the opposite.
 * Null attributes get benefit of the doubt (not rejected).
 */
export function filterCandidates(
  preferences: FruitPreferences,
  candidates: FruitRecord[],
): FruitRecord[] {
  return candidates.filter((candidate) => {
    const attrs = candidate.attributes;

    // Check each boolean dealbreaker
    const booleanChecks: Array<{
      pref: boolean | undefined;
      attr: boolean | null;
    }> = [
      { pref: preferences.hasWorm, attr: attrs.hasWorm },
      { pref: preferences.hasChemicals, attr: attrs.hasChemicals },
      { pref: preferences.hasStem, attr: attrs.hasStem },
      { pref: preferences.hasLeaf, attr: attrs.hasLeaf },
    ];

    for (const { pref, attr } of booleanChecks) {
      // If preference is defined, attribute is known, and they disagree → reject
      if (pref !== undefined && attr !== null && pref !== attr) {
        return false;
      }
    }

    return true;
  });
}

// ============================================================================
// Directional Scoring
// ============================================================================

/**
 * Computes the directional score: how well `candidate.attributes`
 * satisfy `preferences`.
 *
 * @returns Object with total weighted score and per-dimension breakdown
 */
export function computeDirectionalScore(
  preferences: FruitPreferences,
  candidateAttrs: FruitAttributes,
): { score: number; dimensions: DimensionScore[] } {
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
      score: scoreEnum(preferences.shineFactor, candidateAttrs.shineFactor),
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

  const score = dimensions.reduce(
    (sum, d) => sum + d.score * d.weight,
    0,
  );

  return { score, dimensions };
}

/**
 * Computes the harmonic mean of two scores.
 * Returns 0 if either score is 0 (avoids division by zero).
 */
export function harmonicMean(a: number, b: number): number {
  if (a + b === 0) return 0;
  return (2 * a * b) / (a + b);
}

// ============================================================================
// Main Entry Point
// ============================================================================

/**
 * Matches an incoming fruit against a list of candidates.
 *
 * 1. Boolean hard-filter eliminates incompatible candidates
 * 2. Per-dimension weighted scoring computes directional scores
 * 3. Harmonic mean produces mutual score
 * 4. Results are sorted by mutual score, top-K returned
 *
 * @param fruit - The incoming fruit (with preferences)
 * @param candidates - All fruits of the opposite type (with attributes)
 * @param topK - Number of top matches to return (default: 5)
 * @returns Sorted array of MatchResult objects
 */
export function matchFruit(
  fruit: Fruit,
  candidates: FruitRecord[],
  topK: number = TOP_K,
): MatchResult[] {
  // Step 1: Boolean hard filter
  const filtered = filterCandidates(fruit.preferences, candidates);

  // Step 2 & 3: Score each remaining candidate
  const scored: MatchResult[] = filtered.map((candidate) => {
    // How well does the candidate match the fruit's preferences?
    const fruitToCandidate = computeDirectionalScore(
      fruit.preferences,
      candidate.attributes,
    );

    // How well does the fruit match the candidate's preferences?
    const candidateToFruit = computeDirectionalScore(
      candidate.preferences,
      fruit.attributes,
    );

    // Determine which is apple and which is orange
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
      mutualScore: harmonicMean(fruitToCandidate.score, candidateToFruit.score),
      dimensionScores: {
        fruitToCandidate: fruitToCandidate.dimensions,
        candidateToFruit: candidateToFruit.dimensions,
      },
    };
  });

  // Step 4: Sort by mutual score DESC and return top-K
  scored.sort((a, b) => b.mutualScore - a.mutualScore);
  return scored.slice(0, topK);
}

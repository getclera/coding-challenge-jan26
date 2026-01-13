/**
 * Matching Algorithm
 *
 * Implements the compatibility scoring system for fruit matchmaking.
 * Uses normalized values, satisfaction functions, and two-tier scoring.
 */

import type {FruitAttributes, FruitPreferences, FruitRecord, ShineFactor,} from "./surrealdb.ts";

// =============================================================================
// Constants
// =============================================================================

/** Penalty multiplier for each violation (ensures violators rank below non-violators) */
const VIOLATION_PENALTY = 0.01;

/** Ordinal mapping for shine factor */
const SHINE_FACTOR_VALUES: Record<ShineFactor, number> = {
  dull: 0,
  neutral: 0.33,
  shiny: 0.67,
  extraShiny: 1,
};

/** Maximum values for normalization */
const MAX_SIZE = 14;
const MAX_WEIGHT = 350;

// =============================================================================
// Types
// =============================================================================

export interface SatisfactionResult {
  satisfaction: number;
  isViolation: boolean;
}

export interface MatchScore {
  /** How well the candidate meets the seeker's preferences */
  score: number;
  /** Number of preference violations */
  violations: number;
  /** Individual satisfaction scores for each preference */
  satisfactions: Record<string, SatisfactionResult>;
}

export interface MutualMatchResult {
  /** ID of the candidate fruit */
  candidateId: string;
  /** The candidate fruit record */
  candidate: FruitRecord;
  /** Score from seeker's perspective (how well candidate meets seeker's preferences) */
  scoreToCandidate: number;
  /** Score from candidate's perspective (how well seeker meets candidate's preferences) */
  scoreToSeeker: number;
  /** Combined mutual score (geometric mean) */
  mutualScore: number;
  /** Total violations from both directions */
  totalViolations: number;
  /** Detailed satisfaction breakdown */
  details: {
    seekerToCandidate: MatchScore;
    candidateToSeeker: MatchScore;
  };
}

// =============================================================================
// Normalization Functions
// =============================================================================

/**
 * Normalize size to [0, 1]
 */
export function normalizeSize(size: number | null): number | null {
  if (size === null) {
    return null;
  }
  return Math.max(0, Math.min(1, size / MAX_SIZE));
}

/**
 * Normalize weight to [0, 1]
 */
export function normalizeWeight(weight: number | null): number | null {
  if (weight === null) {
    return null;
  }
  return Math.max(0, Math.min(1, weight / MAX_WEIGHT));
}

/**
 * Normalize shine factor to [0, 1]
 */
export function normalizeShine(shine: ShineFactor | null): number | null {
  if (shine === null) {
    return null;
  }
  return SHINE_FACTOR_VALUES[shine] ?? null;
}

/**
 * Normalize boolean to 0 or 1
 */
export function normalizeBoolean(value: boolean | null): number | null {
  if (value === null) {
    return null;
  }
  return value ? 1 : 0;
}

// =============================================================================
// Satisfaction Functions
// =============================================================================

/**
 * Calculate satisfaction for a boolean preference
 */
export function calculateBooleanSatisfaction(
    candidateValue: boolean | null,
    preferredValue: boolean
): SatisfactionResult {
  // Candidate attribute is null - neutral satisfaction
  if (candidateValue === null) {
    return {satisfaction: 0.5, isViolation: false};
  }

  // Check if matches
  if (candidateValue === preferredValue) {
    return {satisfaction: 1.0, isViolation: false};
  }

  // Violation
  return {satisfaction: 0.0, isViolation: true};
}

/**
 * Calculate satisfaction for a numeric range preference
 * Uses Gaussian decay for values outside the range
 */
export function calculateRangeSatisfaction(
    candidateValue: number | null,
    preference: { min?: number; max?: number }
): SatisfactionResult {
  // Candidate attribute is null - neutral satisfaction
  if (candidateValue === null) {
    return {satisfaction: 0.5, isViolation: false};
  }

  const min = preference.min ?? -Infinity;
  const max = preference.max ?? Infinity;

  // Value is within range
  if (candidateValue >= min && candidateValue <= max) {
    return {satisfaction: 1.0, isViolation: false};
  }

  // Value is outside range - calculate Gaussian decay
  let distance: number;
  if (candidateValue < min) {
    distance = min - candidateValue;
  } else {
    distance = candidateValue - max;
  }

  // Gaussian decay: exp(-0.5 * distance^2)
  // Note: We use a scaled distance for reasonable decay rates
  // For size (range ~2-14), a distance of 2 should give ~0.6 satisfaction
  // For weight (range ~50-350), we need different scaling
  const satisfaction = Math.exp(-0.5 * Math.pow(distance / 2, 2));

  return {satisfaction, isViolation: false};
}

/**
 * Calculate satisfaction for shine factor preference
 */
export function calculateShineSatisfaction(
    candidateValue: ShineFactor | null,
    preference: ShineFactor | ShineFactor[]
): SatisfactionResult {
  // Candidate attribute is null - neutral satisfaction
  if (candidateValue === null) {
    return {satisfaction: 0.5, isViolation: false};
  }

  // Normalize preference to array
  const allowedValues = Array.isArray(preference) ? preference : [preference];

  // Check if candidate value is in allowed set
  if (allowedValues.includes(candidateValue)) {
    return {satisfaction: 1.0, isViolation: false};
  }

  // Violation
  return {satisfaction: 0.0, isViolation: true};
}

// =============================================================================
// Scoring Functions
// =============================================================================

/**
 * Calculate how well a candidate meets a seeker's preferences
 */
export function calculateMatchScore(
    candidateAttributes: FruitAttributes,
    seekerPreferences: FruitPreferences
): MatchScore {
  const satisfactions: Record<string, SatisfactionResult> = {};
  let violations = 0;
  const satisfactionValues: number[] = [];

  // Size preference
  if (seekerPreferences.size !== undefined) {
    const result = calculateRangeSatisfaction(
        candidateAttributes.size,
        seekerPreferences.size
    );
    satisfactions.size = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  // Weight preference
  if (seekerPreferences.weight !== undefined) {
    // Scale weight distance for reasonable decay
    const scaledResult = calculateRangeSatisfaction(
        candidateAttributes.weight,
        {
          min: seekerPreferences.weight.min,
          max: seekerPreferences.weight.max,
        }
    );
    // Adjust for weight scale (divide distance by 20 instead of 2)
    if (candidateAttributes.weight !== null) {
      const min = seekerPreferences.weight.min ?? -Infinity;
      const max = seekerPreferences.weight.max ?? Infinity;
      const value = candidateAttributes.weight;

      if (value >= min && value <= max) {
        satisfactions.weight = {satisfaction: 1.0, isViolation: false};
      } else {
        const distance = value < min ? min - value : value - max;
        const satisfaction = Math.exp(-0.5 * Math.pow(distance / 20, 2));
        satisfactions.weight = {satisfaction, isViolation: false};
      }
    } else {
      satisfactions.weight = {satisfaction: 0.5, isViolation: false};
    }
    satisfactionValues.push(satisfactions.weight.satisfaction);
    if (satisfactions.weight.isViolation) {
      violations++;
    }
  }

  // Boolean preferences
  if (seekerPreferences.hasStem !== undefined) {
    const result = calculateBooleanSatisfaction(
        candidateAttributes.hasStem,
        seekerPreferences.hasStem
    );
    satisfactions.hasStem = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  if (seekerPreferences.hasLeaf !== undefined) {
    const result = calculateBooleanSatisfaction(
        candidateAttributes.hasLeaf,
        seekerPreferences.hasLeaf
    );
    satisfactions.hasLeaf = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  if (seekerPreferences.hasWorm !== undefined) {
    const result = calculateBooleanSatisfaction(
        candidateAttributes.hasWorm,
        seekerPreferences.hasWorm
    );
    satisfactions.hasWorm = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  if (seekerPreferences.hasChemicals !== undefined) {
    const result = calculateBooleanSatisfaction(
        candidateAttributes.hasChemicals,
        seekerPreferences.hasChemicals
    );
    satisfactions.hasChemicals = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  // Shine factor preference
  if (seekerPreferences.shineFactor !== undefined) {
    const result = calculateShineSatisfaction(
        candidateAttributes.shineFactor,
        seekerPreferences.shineFactor
    );
    satisfactions.shineFactor = result;
    satisfactionValues.push(result.satisfaction);
    if (result.isViolation) {
      violations++;
    }
  }

  // Calculate final score using geometric mean with violation penalty
  let score: number;
  if (satisfactionValues.length === 0) {
    // No preferences specified - perfect score
    score = 1.0;
  } else {
    // Geometric mean of satisfactions
    const product = satisfactionValues.reduce((acc, val) => acc * val, 1);
    const geometricMean = Math.pow(product, 1 / satisfactionValues.length);

    // Apply violation penalty
    score = geometricMean * Math.pow(VIOLATION_PENALTY, violations);
  }

  return {score, violations, satisfactions};
}

/**
 * Calculate mutual match score between two fruits
 */
export function calculateMutualScore(
    seeker: FruitRecord,
    candidate: FruitRecord
): MutualMatchResult {
  // Score from seeker's perspective
  const seekerToCandidate = calculateMatchScore(
      candidate.attributes,
      seeker.preferences
  );

  // Score from candidate's perspective
  const candidateToSeeker = calculateMatchScore(
      seeker.attributes,
      candidate.preferences
  );

  // Mutual score is geometric mean of both directions
  const mutualScore = Math.sqrt(
      seekerToCandidate.score * candidateToSeeker.score
  );

  return {
    candidateId: candidate.id || "",
    candidate,
    scoreToCandidate: seekerToCandidate.score,
    scoreToSeeker: candidateToSeeker.score,
    mutualScore,
    totalViolations: seekerToCandidate.violations + candidateToSeeker.violations,
    details: {
      seekerToCandidate,
      candidateToSeeker,
    },
  };
}

/**
 * Find the best matches for a seeker from a pool of candidates
 */
export function findBestMatches(
    seeker: FruitRecord,
    candidates: FruitRecord[],
    topK: number = 5
): MutualMatchResult[] {
  // Calculate mutual scores for all candidates
  const results = candidates.map((candidate) =>
      calculateMutualScore(seeker, candidate)
  );

  // Sort by mutual score (descending)
  results.sort((a, b) => b.mutualScore - a.mutualScore);

  // Return top K
  return results.slice(0, topK);
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Format a match result for display
 */
export function formatMatchResult(result: MutualMatchResult): string {
  const scorePercent = (result.mutualScore * 100).toFixed(1);
  const violations = result.totalViolations;

  return `Match Score: ${scorePercent}% (${violations} violation${violations !== 1 ? "s" : ""})`;
}

/**
 * Get a human-readable explanation of why a match is good or bad
 */
export function explainMatch(result: MutualMatchResult): string[] {
  const explanations: string[] = [];
  const {seekerToCandidate, candidateToSeeker} = result.details;

  // Explain seeker's perspective
  for (const [key, sat] of Object.entries(seekerToCandidate.satisfactions)) {
    if (sat.isViolation) {
      explanations.push(`❌ Candidate violates seeker's ${key} preference`);
    } else if (sat.satisfaction === 1.0) {
      explanations.push(`✅ Candidate meets seeker's ${key} preference perfectly`);
    } else if (sat.satisfaction < 0.7) {
      explanations.push(`⚠️ Candidate partially meets seeker's ${key} preference`);
    }
  }

  // Explain candidate's perspective
  for (const [key, sat] of Object.entries(candidateToSeeker.satisfactions)) {
    if (sat.isViolation) {
      explanations.push(`❌ Seeker violates candidate's ${key} preference`);
    } else if (sat.satisfaction === 1.0) {
      explanations.push(`✅ Seeker meets candidate's ${key} preference perfectly`);
    } else if (sat.satisfaction < 0.7) {
      explanations.push(`⚠️ Seeker partially meets candidate's ${key} preference`);
    }
  }

  return explanations;
}

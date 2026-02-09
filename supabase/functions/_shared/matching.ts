/**
 * Matching Algorithm
 * 
 * Calculates compatibility scores between fruits based on their preferences.
 * Uses a greedy approach: find the best matches for a given fruit from the pool.
 */

import type { Fruit, FruitAttributes, FruitPreferences, ShineFactor } from "./generateFruit.ts";
import type { StoredFruit } from "./surrealdb.ts";

// =============================================================================
// Types
// =============================================================================

export interface DirectionalScore {
  /** Compatibility score (0-100) */
  score: number;
  /** Number of criteria that could be evaluated */
  criteriaEvaluated: number;
  /** Total criteria that had preferences */
  criteriaTotal: number;
  /** Confidence: what percentage of criteria we could actually evaluate */
  confidence: number;
}

export interface MatchScore {
  /** The matched fruit */
  fruit: StoredFruit;
  /** How well the candidate meets the searcher's preferences (0-100) */
  searcherToCandidate: DirectionalScore;
  /** How well the searcher meets the candidate's preferences (0-100) */
  candidateToSearcher: DirectionalScore;
  /** Combined mutual score (0-100) */
  mutualScore: number;
  /** Combined confidence (0-100) */
  confidence: number;
}

export interface MatchResult {
  /** The fruit that was searching */
  searcher: StoredFruit;
  /** Ranked list of matches (best first) */
  matches: MatchScore[];
  /** Total candidates evaluated */
  totalCandidates: number;
}

// =============================================================================
// Scoring Functions
// =============================================================================

// Match results:
// - undefined: no preference (skip, don't count)
// - true: preference met
// - false: preference not met
// - null: unknown/can't determine (skip in lenient mode)

/**
 * Check if a numeric value falls within a preference range
 */
function matchesRange(
  value: number | null,
  range: { min?: number; max?: number } | undefined
): boolean | null | undefined {
  if (!range) return undefined; // No preference
  if (value === null) return null; // Unknown
  
  const { min, max } = range;
  if (min !== undefined && value < min) return false;
  if (max !== undefined && value > max) return false;
  return true;
}

/**
 * Check if a boolean value matches a preference
 */
function matchesBoolean(
  value: boolean | null,
  preference: boolean | undefined
): boolean | null | undefined {
  if (preference === undefined) return undefined; // No preference
  if (value === null) return null; // Unknown
  return value === preference;
}

/**
 * Check if an enum value matches a preference (single or array)
 */
function matchesEnum(
  value: ShineFactor | null,
  preference: ShineFactor | ShineFactor[] | undefined
): boolean | null | undefined {
  if (preference === undefined) return undefined; // No preference
  if (value === null) return null; // Unknown
  
  if (Array.isArray(preference)) {
    return preference.includes(value);
  }
  return value === preference;
}

/**
 * Calculate how well a candidate's attributes match a searcher's preferences
 * 
 * Uses lenient null handling: unknown attributes are skipped, not penalized.
 * Returns both the score and confidence metrics.
 */
function calculateDirectionalScore(
  candidateAttrs: FruitAttributes,
  searcherPrefs: FruitPreferences
): DirectionalScore {
  const results = [
    matchesRange(candidateAttrs.size, searcherPrefs.size),
    matchesRange(candidateAttrs.weight, searcherPrefs.weight),
    matchesBoolean(candidateAttrs.hasStem, searcherPrefs.hasStem),
    matchesBoolean(candidateAttrs.hasLeaf, searcherPrefs.hasLeaf),
    matchesBoolean(candidateAttrs.hasWorm, searcherPrefs.hasWorm),
    matchesEnum(candidateAttrs.shineFactor, searcherPrefs.shineFactor),
    matchesBoolean(candidateAttrs.hasChemicals, searcherPrefs.hasChemicals),
  ];
  
  // Filter out undefined (no preference) - those don't count
  const activeResults = results.filter(r => r !== undefined);
  
  // If no active preferences, they're happy with anyone
  if (activeResults.length === 0) {
    return {
      score: 100,
      criteriaEvaluated: 0,
      criteriaTotal: 0,
      confidence: 100,
    };
  }
  
  // Filter out null (unknown) - lenient approach
  const evaluableResults = activeResults.filter(r => r !== null) as boolean[];
  const criteriaTotal = activeResults.length;
  const criteriaEvaluated = evaluableResults.length;
  
  // If we couldn't evaluate anything, return 0 score with 0 confidence
  if (criteriaEvaluated === 0) {
    return {
      score: 0,
      criteriaEvaluated: 0,
      criteriaTotal,
      confidence: 0,
    };
  }
  
  // Score: count true values
  const matchCount = evaluableResults.filter(r => r === true).length;
  const score = Math.round((matchCount / criteriaEvaluated) * 100);
  const confidence = Math.round((criteriaEvaluated / criteriaTotal) * 100);
  
  return {
    score,
    criteriaEvaluated,
    criteriaTotal,
    confidence,
  };
}

/**
 * Calculate full match scores between two fruits
 */
export function calculateMatchScore(
  searcher: StoredFruit,
  candidate: StoredFruit
): MatchScore {
  // How well does the candidate meet the searcher's preferences?
  const searcherToCandidate = calculateDirectionalScore(
    candidate.attributes,
    searcher.preferences
  );
  
  // How well does the searcher meet the candidate's preferences?
  const candidateToSearcher = calculateDirectionalScore(
    searcher.attributes,
    candidate.preferences
  );
  
  // Mutual score: average of both scores
  // Weight by confidence if one side has more evaluable data
  const mutualScore = Math.round(
    (searcherToCandidate.score + candidateToSearcher.score) / 2
  );
  
  // Combined confidence: average of both confidences
  const confidence = Math.round(
    (searcherToCandidate.confidence + candidateToSearcher.confidence) / 2
  );
  
  return {
    fruit: candidate,
    searcherToCandidate,
    candidateToSearcher,
    mutualScore,
    confidence,
  };
}

// Re-export config types so existing consumers don't break
export { type MatchingConfig, type LLMConfig, type AdminConfig, DEFAULT_MATCHING_CONFIG, DEFAULT_LLM_CONFIG, DEFAULT_ADMIN_CONFIG } from "./config.ts";
import { type MatchingConfig, DEFAULT_MATCHING_CONFIG } from "./config.ts";

/**
 * Find the best matches for a fruit from a pool of candidates
 */
export function findMatches(
  searcher: StoredFruit,
  candidates: StoredFruit[],
  config: Partial<MatchingConfig> = {}
): MatchResult {
  const { limit, minScore, minConfidence } = { ...DEFAULT_MATCHING_CONFIG, ...config };

  // Calculate scores for all candidates
  const scores = candidates.map(candidate => calculateMatchScore(searcher, candidate));
  
  // Filter by minimum score and confidence, then sort and limit
  const rankedMatches = scores
    .filter(score => score.mutualScore >= minScore && score.confidence >= minConfidence)
    .sort((a, b) => b.mutualScore - a.mutualScore)
    .slice(0, limit);
  
  return {
    searcher,
    matches: rankedMatches,
    totalCandidates: candidates.length,
  };
}

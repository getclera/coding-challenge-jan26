/**
 * Matching Algorithm
 *
 * Calculates compatibility scores between apples and oranges based on
 * how well each fruit's attributes satisfy the other's preferences.
 */

import type {
  FruitAttributes,
  FruitPreferences,
  NumberRange,
  ShineFactor,
} from "./db.ts";

// ============================================================================
// Types
// ============================================================================

/**
 * Directional match metrics (apple→orange or orange→apple)
 */
export interface DirectionalMetrics {
  score: number;          // 0-100: compatibility score
  completeness: number;   // 0-100: % of seeker's preferences we could evaluate
  evaluated: number;      // Count: how many preferences were checked
}

/**
 * Enhanced match score with directional and combined metrics
 */
export interface MatchScore {
  // Directional metrics (kept separate)
  appleToOrange: DirectionalMetrics;
  orangeToApple: DirectionalMetrics;

  // Combined metrics
  combined: {
    score: number;          // 0-100: average of directional scores
    completeness: number;   // 0-100: average of directional completeness
  };

  // Legacy fields (for backward compatibility)
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  appleCompleteness: number;
  orangeCompleteness: number;
  applePreferencesCount: number;
  orangePreferencesCount: number;
  applePreferencesEvaluated: number;
  orangePreferencesEvaluated: number;
  matchConfidence: number;
}

export interface Fruit {
  type: "apple" | "orange";
  name: string;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
}

// ============================================================================
// Preference Matching Functions
// ============================================================================

/**
 * Check if a numeric value satisfies a range preference
 * Returns: 1 (satisfied), 0 (not satisfied or unknown)
 */
function matchesNumberRange(
  value: number | null,
  range: NumberRange
): number {
  // If value is unknown, penalize the score (completeness will track data availability)
  if (value === null) return 0;

  const meetsMin = range.min === undefined || value >= range.min;
  const meetsMax = range.max === undefined || value <= range.max;

  return meetsMin && meetsMax ? 1 : 0;
}

/**
 * Check if a boolean value satisfies a boolean preference
 * Returns: 1 (satisfied), 0 (not satisfied or unknown)
 */
function matchesBoolean(
  value: boolean | null,
  preference: boolean
): number {
  // If value is unknown, penalize the score (completeness will track data availability)
  if (value === null) return 0;

  return value === preference ? 1 : 0;
}

/**
 * Check if a shine factor satisfies a shine preference
 * Preference can be a single value or array of acceptable values
 * Returns: 1 (satisfied), 0 (not satisfied or unknown)
 */
function matchesShineFactor(
  value: ShineFactor | null,
  preference: ShineFactor | ShineFactor[]
): number {
  // If value is unknown, penalize the score (completeness will track data availability)
  if (value === null) return 0;

  const acceptableValues = Array.isArray(preference)
    ? preference
    : [preference];

  return acceptableValues.includes(value) ? 1 : 0;
}

// ============================================================================
// Completeness Calculation
// ============================================================================

/**
 * Calculate match-specific completeness
 *
 * For the preferences that the seeker cares about, what percentage of
 * candidate's attributes are non-null (available for evaluation)?
 *
 * @param candidateAttributes - Attributes of the fruit being evaluated
 * @param seekerPreferences - Preferences of the fruit seeking a match
 * @returns Percentage (0-100) of seeker's preferences with available data
 */
export function calculateMatchCompleteness(
  candidateAttributes: FruitAttributes,
  seekerPreferences: FruitPreferences
): number {
  // BUG FIX: Combine mustHaves and niceToHaves into a single object
  const allPrefs = {
    ...seekerPreferences.niceToHaves,
    ...seekerPreferences.mustHaves
  };
  const preferences = Object.entries(allPrefs);

  // If no preferences specified, completeness is 100% (nothing to check)
  if (preferences.length === 0) {
    return 100;
  }

  let availableCount = 0;

  for (const [key, _] of preferences) {
    let hasData = false;

    switch (key) {
      case "size":
        hasData = candidateAttributes.size !== null;
        break;
      case "weight":
        hasData = candidateAttributes.weight !== null;
        break;
      case "hasStem":
        hasData = candidateAttributes.hasStem !== null;
        break;
      case "hasLeaf":
        hasData = candidateAttributes.hasLeaf !== null;
        break;
      case "hasWorm":
        hasData = candidateAttributes.hasWorm !== null;
        break;
      case "shineFactor":
        hasData = candidateAttributes.shineFactor !== null;
        break;
      case "hasChemicals":
        hasData = candidateAttributes.hasChemicals !== null;
        break;
    }

    if (hasData) {
      availableCount++;
    }
  }

  return (availableCount / preferences.length) * 100;
}

/**
 * Calculate what percentage of a fruit's attributes are non-null (LEGACY)
 *
 * @deprecated Use calculateMatchCompleteness for match-specific completeness
 * @param attributes - The fruit's attributes
 * @returns Percentage (0-100) of non-null attributes
 */
export function calculateCompleteness(attributes: FruitAttributes): number {
  const totalAttributes = 7;
  let nonNullCount = 0;

  if (attributes.size !== null) nonNullCount++;
  if (attributes.weight !== null) nonNullCount++;
  if (attributes.hasStem !== null) nonNullCount++;
  if (attributes.hasLeaf !== null) nonNullCount++;
  if (attributes.hasWorm !== null) nonNullCount++;
  if (attributes.shineFactor !== null) nonNullCount++;
  if (attributes.hasChemicals !== null) nonNullCount++;

  return (nonNullCount / totalAttributes) * 100;
}

/**
 * Count how many preferences are specified
 *
 * @param preferences - The fruit's preferences
 * @returns Count of preferences (0-7)
 */
export function countPreferences(preferences: FruitPreferences): number {
  return Object.keys(preferences).length;
}

// ============================================================================
// Must-Haves Checking
// ============================================================================

/**
 * Result of checking must-have requirements
 */
export interface MustHavesResult {
  passed: boolean;
  details: {
    checked: number;      // Total number of must-haves
    satisfied: number;    // Number of must-haves satisfied
    failed: Array<{       // Must-haves that failed
      key: string;
      required: any;
      actual: any;
    }>;
  };
}

/**
 * Check if candidate satisfies seeker's must-have requirements
 *
 * Must-haves are non-negotiable requirements. Unlike nice-to-haves where
 * null = 0.5 (neutral), for must-haves null = FAIL (too risky to assume).
 *
 * @param candidateAttributes - Attributes of the fruit being evaluated
 * @param seekerMustHaves - Must-have requirements from dataset-modified.json
 * @returns Result indicating if all must-haves passed and details
 */
export function checkMustHaves(
  candidateAttributes: FruitAttributes,
  seekerMustHaves: Record<string, any>
): MustHavesResult {
  const failed: Array<{ key: string; required: any; actual: any }> = [];

  for (const [key, required] of Object.entries(seekerMustHaves)) {
    const actual = candidateAttributes[key as keyof FruitAttributes];

    // Missing data on must-have = FAIL (too risky to assume)
    if (actual === null) {
      failed.push({ key, required, actual: null });
      continue;
    }

    // Check requirement based on type
    let satisfied = false;

    if (typeof required === "boolean") {
      // Boolean must-have (e.g., hasWorm: false)
      satisfied = actual === required;
    } else if (
      typeof required === "object" &&
      ("min" in required || "max" in required)
    ) {
      // Range must-have (e.g., size: { min: 5, max: 10 })
      const numActual = actual as number;
      const range = required as NumberRange;
      const meetsMin = range.min === undefined || numActual >= range.min;
      const meetsMax = range.max === undefined || numActual <= range.max;
      satisfied = meetsMin && meetsMax;
    } else if (Array.isArray(required)) {
      // Array of acceptable values (e.g., shineFactor: ["shiny", "extraShiny"])
      satisfied = required.includes(actual);
    } else {
      // Direct equality (e.g., shineFactor: "shiny")
      satisfied = actual === required;
    }

    if (!satisfied) {
      failed.push({ key, required, actual });
    }
  }

  return {
    passed: failed.length === 0,
    details: {
      checked: Object.keys(seekerMustHaves).length,
      satisfied: Object.keys(seekerMustHaves).length - failed.length,
      failed,
    },
  };
}

// ============================================================================
// Main Matching Logic
// ============================================================================

/**
 * Calculate how well candidateAttributes satisfy seekerPreferences
 *
 * For each preference that the seeker specifies, check if the candidate
 * satisfies it. Return the percentage of satisfied preferences.
 * NOTE: This only evaluates nice-to-haves. Must-haves are checked separately.
 *
 * @param candidateAttributes - The attributes of the fruit being evaluated
 * @param seekerPreferences - The preferences of the fruit seeking a match
 * @returns Object with score (0-100) and count of preferences evaluated
 */
export function calculateCompatibilityScore(
  candidateAttributes: FruitAttributes,
  seekerPreferences: FruitPreferences
): { score: number; evaluated: number } {
  let totalPoints = 0;
  let maxPoints = 0;
  let evaluated = 0;

  // FIRST: Check mustHaves (deal-breakers)
  // If ANY mustHave fails, the match is incompatible (score = 0)
  if (seekerPreferences?.mustHaves) {
    const mustHaves = Object.entries(seekerPreferences.mustHaves);

    for (const [key, preferenceValue] of mustHaves) {
      if (preferenceValue === undefined) continue;

      evaluated += 1;
      let passes = false;

      switch (key) {
        case "size":
          if (preferenceValue && typeof preferenceValue === "object" && ("min" in preferenceValue || "max" in preferenceValue)) {
            passes = matchesNumberRange(candidateAttributes.size, preferenceValue as NumberRange) > 0.5;
          }
          break;
        case "weight":
          if (preferenceValue && typeof preferenceValue === "object" && ("min" in preferenceValue || "max" in preferenceValue)) {
            passes = matchesNumberRange(candidateAttributes.weight, preferenceValue as NumberRange) > 0.5;
          }
          break;
        case "hasStem":
          passes = matchesBoolean(candidateAttributes.hasStem, preferenceValue as boolean) === 1;
          break;
        case "hasLeaf":
          passes = matchesBoolean(candidateAttributes.hasLeaf, preferenceValue as boolean) === 1;
          break;
        case "hasWorm":
          passes = matchesBoolean(candidateAttributes.hasWorm, preferenceValue as boolean) === 1;
          break;
        case "shineFactor":
          passes = matchesShineFactor(candidateAttributes.shineFactor, preferenceValue as ShineFactor | ShineFactor[]) === 1;
          break;
        case "hasChemicals":
          passes = matchesBoolean(candidateAttributes.hasChemicals, preferenceValue as boolean) === 1;
          break;
      }

      // If any mustHave fails, instant rejection
      if (!passes) {
        return { score: 0, evaluated };
      }
    }
  }

  // SECOND: Check niceToHaves (preferences that contribute to score)
  if (!seekerPreferences?.niceToHaves) {
    return { score: 100, evaluated };
  }

  const preferences = Object.entries(seekerPreferences.niceToHaves);

  // If no nice-to-haves but all mustHaves passed, perfect match
  if (preferences.length === 0) {
    return { score: 100, evaluated };
  }

  // Check each preference
  for (const [key, preferenceValue] of preferences) {
    // Skip if preference value is undefined (shouldn't happen, but safety)
    if (preferenceValue === undefined) continue;

    maxPoints += 1;
    evaluated += 1;

    let points = 0;

    switch (key) {
      case "size":
        if (preferenceValue && typeof preferenceValue === "object" && ("min" in preferenceValue || "max" in preferenceValue)) {
          points = matchesNumberRange(
            candidateAttributes.size,
            preferenceValue as NumberRange
          );
        }
        break;

      case "weight":
        if (preferenceValue && typeof preferenceValue === "object" && ("min" in preferenceValue || "max" in preferenceValue)) {
          points = matchesNumberRange(
            candidateAttributes.weight,
            preferenceValue as NumberRange
          );
        }
        break;

      case "hasStem":
        points = matchesBoolean(
          candidateAttributes.hasStem,
          preferenceValue as boolean
        );
        break;

      case "hasLeaf":
        points = matchesBoolean(
          candidateAttributes.hasLeaf,
          preferenceValue as boolean
        );
        break;

      case "hasWorm":
        points = matchesBoolean(
          candidateAttributes.hasWorm,
          preferenceValue as boolean
        );
        break;

      case "shineFactor":
        points = matchesShineFactor(
          candidateAttributes.shineFactor,
          preferenceValue as ShineFactor | ShineFactor[]
        );
        break;

      case "hasChemicals":
        points = matchesBoolean(
          candidateAttributes.hasChemicals,
          preferenceValue as boolean
        );
        break;

      default:
        // Unknown preference type - skip
        maxPoints -= 1;
        continue;
    }

    totalPoints += points;
  }

  // Return percentage (0-100) and count evaluated
  const score = maxPoints === 0 ? 100 : (totalPoints / maxPoints) * 100;
  return { score, evaluated };
}

/**
 * Calculate bidirectional match scores between an apple and an orange
 *
 * @param apple - The apple fruit
 * @param orange - The orange fruit
 * @returns Enhanced match scores with directional and combined metrics
 */
export function calculateMatch(apple: Fruit, orange: Fruit): MatchScore {
  // Calculate compatibility scores
  const appleToOrangeScore = calculateCompatibilityScore(
    orange.attributes,
    apple.preferences
  );
  const orangeToAppleScore = calculateCompatibilityScore(
    apple.attributes,
    orange.preferences
  );

  // Calculate match-specific completeness
  const appleToOrangeCompleteness = calculateMatchCompleteness(
    orange.attributes,
    apple.preferences
  );
  const orangeToAppleCompleteness = calculateMatchCompleteness(
    apple.attributes,
    orange.preferences
  );

  // Calculate legacy completeness (for backward compatibility)
  const appleCompleteness = calculateCompleteness(apple.attributes);
  const orangeCompleteness = calculateCompleteness(orange.attributes);

  // Count preferences
  const applePreferencesCount = countPreferences(apple.preferences);
  const orangePreferencesCount = countPreferences(orange.preferences);

  // Calculate legacy confidence (for backward compatibility)
  const appleToOrangeConfidence = (orangeCompleteness * applePreferencesCount) / 7;
  const orangeToAppleConfidence = (appleCompleteness * orangePreferencesCount) / 7;
  const matchConfidence = (appleToOrangeConfidence + orangeToAppleConfidence) / 2;

  // Mutual score uses harmonic mean to penalize one-sided matches
  // Harmonic mean: 2 * (a * b) / (a + b)
  // If either score is 0, the result is 0 (one-sided match = bad match)
  const sum = appleToOrangeScore.score + orangeToAppleScore.score;
  const mutualScore = sum === 0
    ? 0
    : (2 * appleToOrangeScore.score * orangeToAppleScore.score) / sum;

  const completenessSum = appleToOrangeCompleteness + orangeToAppleCompleteness;
  const combinedCompleteness = completenessSum === 0
    ? 0
    : (2 * appleToOrangeCompleteness * orangeToAppleCompleteness) / completenessSum;

  return {
    // New directional metrics
    appleToOrange: {
      score: Math.round(appleToOrangeScore.score * 10) / 10,
      completeness: Math.round(appleToOrangeCompleteness * 10) / 10,
      evaluated: appleToOrangeScore.evaluated,
    },
    orangeToApple: {
      score: Math.round(orangeToAppleScore.score * 10) / 10,
      completeness: Math.round(orangeToAppleCompleteness * 10) / 10,
      evaluated: orangeToAppleScore.evaluated,
    },

    // Combined metrics
    combined: {
      score: Math.round(mutualScore * 10) / 10,
      completeness: Math.round(combinedCompleteness * 10) / 10,
    },

    // Legacy fields (for backward compatibility)
    appleToOrangeScore: Math.round(appleToOrangeScore.score * 10) / 10,
    orangeToAppleScore: Math.round(orangeToAppleScore.score * 10) / 10,
    mutualScore: Math.round(mutualScore * 10) / 10,
    appleCompleteness: Math.round(appleCompleteness * 10) / 10,
    orangeCompleteness: Math.round(orangeCompleteness * 10) / 10,
    applePreferencesCount,
    orangePreferencesCount,
    applePreferencesEvaluated: appleToOrangeScore.evaluated,
    orangePreferencesEvaluated: orangeToAppleScore.evaluated,
    matchConfidence: Math.round(matchConfidence * 10) / 10,
  };
}

/**
 * Find the best matches for a fruit from a list of candidates
 *
 * @param seeker - The fruit looking for a match
 * @param candidates - Array of potential matches (opposite type)
 * @param limit - Maximum number of matches to return (default: 10)
 * @returns Array of candidates with their match scores, sorted by mutual score
 */
export function findBestMatches(
  seeker: Fruit,
  candidates: Fruit[],
  limit = 10
): Array<{ fruit: Fruit; score: MatchScore }> {
  // Calculate scores for all candidates
  const scoredCandidates = candidates.map((candidate) => {
    let score: MatchScore;

    if (seeker.type === "apple") {
      score = calculateMatch(seeker, candidate);
    } else {
      // seeker is orange, so swap the order
      score = calculateMatch(candidate, seeker);
    }

    return { fruit: candidate, score };
  });

  // Sort by mutual score (descending)
  scoredCandidates.sort((a, b) => b.score.mutualScore - a.score.mutualScore);

  // Return top N matches
  return scoredCandidates.slice(0, limit);
}

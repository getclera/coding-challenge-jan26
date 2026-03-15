/**
 * Decision Matrix for Match Recommendations
 *
 * Maps (score, completeness) to actionable recommendations
 */

import type { FruitAttributes, FruitPreferences } from "./db.ts";

// ============================================================================
// Types
// ============================================================================

export type MatchAction =
  | "STRONG_RECOMMEND"
  | "RECOMMEND"
  | "CAUTIOUS_RECOMMEND"
  | "MODERATE_MATCH"
  | "TENTATIVE"
  | "REQUEST_DATA"
  | "SOFT_REJECT"
  | "HOLD"
  | "REJECT";  // Must-haves failed - deal-breaker

export interface MissingFields {
  candidateAttributes: string[];  // Missing on the matched fruit
  candidatePreferences: string[];
  seekerAttributes: string[];     // Missing on the seeking fruit
  seekerPreferences: string[];
}

export interface DataRequest {
  needed: boolean;
  impact: "HIGH" | "MEDIUM" | "LOW";
  missingFields: MissingFields;
  promptTemplate: string;
  ctaButton: string;
}

export interface MatchDecision {
  action: MatchAction;
  priority: number;           // 1 (best) to 99 (reject)
  stars: number;              // 0-5 for UI display
  icon: string;               // Emoji
  showToUser: boolean;
  mustHavesPassed: boolean;   // Whether must-haves check passed
  mustHavesDetails?: {        // Details if must-haves failed
    failed: Array<{
      key: string;
      required: any;
      actual: any;
    }>;
  };
  dataRequest?: DataRequest;
  recommendationTemplate: string;  // For LLM prompt
}

// ============================================================================
// Thresholds
// ============================================================================

const SCORE_THRESHOLDS = {
  HIGH: 70,
  MEDIUM: 40,
};

const COMPLETENESS_THRESHOLDS = {
  HIGH: 80,  // Changed from 75 to ensure REQUEST_DATA triggers below 80%
  MEDIUM: 50,
};

type Level = "HIGH" | "MEDIUM" | "LOW";

function categorizeScore(score: number): Level {
  if (score >= SCORE_THRESHOLDS.HIGH) return "HIGH";
  if (score >= SCORE_THRESHOLDS.MEDIUM) return "MEDIUM";
  return "LOW";
}

function categorizeCompleteness(completeness: number): Level {
  if (completeness >= COMPLETENESS_THRESHOLDS.HIGH) return "HIGH";
  if (completeness >= COMPLETENESS_THRESHOLDS.MEDIUM) return "MEDIUM";
  return "LOW";
}

// ============================================================================
// Missing Fields Detection
// ============================================================================

/**
 * Identify which fields are missing for match evaluation
 */
export function identifyMissingFields(
  candidateAttributes: FruitAttributes,
  candidatePreferences: FruitPreferences,
  seekerAttributes: FruitAttributes,
  seekerPreferences: FruitPreferences
): MissingFields {
  const missing: MissingFields = {
    candidateAttributes: [],
    candidatePreferences: [],
    seekerAttributes: [],
    seekerPreferences: [],
  };

  // Check which seeker preferences can't be evaluated (missing candidate attributes)
  for (const key of Object.keys(seekerPreferences)) {
    const attrKey = key as keyof FruitAttributes;
    if (candidateAttributes[attrKey] === null) {
      missing.candidateAttributes.push(key);
    }
  }

  // Check which candidate preferences can't be evaluated (missing seeker attributes)
  for (const key of Object.keys(candidatePreferences)) {
    const attrKey = key as keyof FruitAttributes;
    if (seekerAttributes[attrKey] === null) {
      missing.seekerAttributes.push(key);
    }
  }

  return missing;
}

// ============================================================================
// Decision Matrix
// ============================================================================

const DECISION_GRID: Record<Level, Record<Level, MatchDecision>> = {
  HIGH: {
    HIGH: {
      action: "STRONG_RECOMMEND",
      priority: 1,
      stars: 5,
      icon: "⭐⭐⭐⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Excellent match! Passes all requirements and scores {score}% on preferences. High confidence based on complete data ({completeness}% completeness).",
    },
    MEDIUM: {
      action: "RECOMMEND",
      priority: 2,
      stars: 4,
      icon: "⭐⭐⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Great match! Scores {score}% on preferences. Some data is missing ({completeness}% completeness) but available information is solid.",
    },
    LOW: {
      action: "CAUTIOUS_RECOMMEND",
      priority: 3,
      stars: 3,
      icon: "⭐⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Promising match! Scores {score}% on known preferences, though we have limited data ({completeness}% completeness). Consider requesting more information to confirm.",
    },
  },
  MEDIUM: {
    HIGH: {
      action: "MODERATE_MATCH",
      priority: 4,
      stars: 3,
      icon: "⭐⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Moderate match. Scores {score}% on preferences with good data availability ({completeness}% completeness). Not ideal but worth considering.",
    },
    MEDIUM: {
      action: "TENTATIVE",
      priority: 5,
      stars: 2,
      icon: "⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Tentative match. Scores {score}% on preferences with moderate data ({completeness}% completeness). Could work but needs more evaluation.",
    },
    LOW: {
      action: "TENTATIVE",
      priority: 6,
      stars: 2,
      icon: "⭐⭐",
      showToUser: true,
      recommendationTemplate:
        "Tentative match. Scores {score}% on preferences but limited data ({completeness}% completeness). More information would help assess compatibility.",
    },
  },
  LOW: {
    HIGH: {
      action: "SOFT_REJECT",
      priority: 7,
      stars: 1,
      icon: "⭐",
      showToUser: false,
      recommendationTemplate:
        "Not a strong match. Scores only {score}% on preferences with good data availability ({completeness}% completeness). Confident this isn't a good fit.",
    },
    MEDIUM: {
      action: "SOFT_REJECT",
      priority: 8,
      stars: 1,
      icon: "⭐",
      showToUser: false,
      recommendationTemplate:
        "Weak match with incomplete data. Scores {score}% on preferences with {completeness}% completeness. More data needed, though current indicators suggest poor compatibility.",
    },
    LOW: {
      action: "HOLD",
      priority: 9,
      stars: 0,
      icon: "⏸️",
      showToUser: false,
      recommendationTemplate:
        "Insufficient data. Scores {score}% but only {completeness}% data completeness. Cannot assess compatibility without more information.",
    },
  },
};

// ============================================================================
// Main Decision Function
// ============================================================================

/**
 * Make a match decision based on must-haves, score, and completeness
 *
 * Must-haves are checked FIRST - if they fail, immediately return REJECT
 * regardless of score or completeness.
 *
 * Zero-score matches are also REJECTED (no compatibility at all).
 */
export function makeMatchDecision(
  score: number,
  completeness: number,
  candidateAttributes: FruitAttributes,
  candidatePreferences: FruitPreferences,
  seekerAttributes: FruitAttributes,
  seekerPreferences: FruitPreferences,
  mustHavesPassed?: boolean,
  mustHavesDetails?: { failed: Array<{ key: string; required: any; actual: any }> }
): MatchDecision {
  // Check must-haves FIRST - this is a gate before considering score/completeness
  if (mustHavesPassed === false) {
    return {
      action: "REJECT",
      priority: 99,
      stars: 0,
      icon: "⛔",
      showToUser: false,
      mustHavesPassed: false,
      mustHavesDetails,
      recommendationTemplate:
        mustHavesDetails && mustHavesDetails.failed.length > 0
          ? `Deal-breaker: ${mustHavesDetails.failed.map((f) => `${f.key} requirement not met`).join(", ")}`
          : "Deal-breaker: Required conditions not met",
    };
  }

  // Check for 0% score - absolute incompatibility (REJECT regardless of completeness)
  if (score <= 0) {
    return {
      action: "REJECT",
      priority: 98,
      stars: 0,
      icon: "⛔",
      showToUser: false,
      mustHavesPassed: true,
      recommendationTemplate:
        "Zero compatibility. No alignment on preferences with {completeness}% data completeness. Not a viable match.",
    };
  }

  const scoreLevel = categorizeScore(score);
  const completenessLevel = categorizeCompleteness(completeness);

  const decision = { ...DECISION_GRID[scoreLevel][completenessLevel] };
  decision.mustHavesPassed = mustHavesPassed !== false;  // Default to true if not specified

  // Identify missing fields
  const missingFields = identifyMissingFields(
    candidateAttributes,
    candidatePreferences,
    seekerAttributes,
    seekerPreferences
  );

  const totalMissing =
    missingFields.candidateAttributes.length +
    missingFields.seekerAttributes.length;

  // Add data request to ALL decisions when completeness < 100%
  // "Need Data" is orthogonal to the star rating - it's a flag, not a decision type
  if (completeness < 100 && totalMissing > 0) {
    const impact: "HIGH" | "MEDIUM" | "LOW" =
      scoreLevel === "HIGH" ? "HIGH" : scoreLevel === "MEDIUM" ? "MEDIUM" : "LOW";

    const promptMessage =
      scoreLevel === "HIGH"
        ? `To confirm this promising match, please provide: ${missingFields.candidateAttributes.join(", ")}`
        : scoreLevel === "MEDIUM"
        ? `To better evaluate this match, please provide: ${missingFields.candidateAttributes.join(", ")}`
        : `To properly assess this match, please provide: ${missingFields.candidateAttributes.join(", ")}`;

    decision.dataRequest = {
      needed: true,
      impact,
      missingFields,
      promptTemplate: promptMessage,
      ctaButton: impact === "HIGH" ? "Complete Profile to Confirm Match" : "Add Missing Data",
    };
  }

  // Replace template variables
  decision.recommendationTemplate = decision.recommendationTemplate
    .replace("{score}", score.toFixed(1))
    .replace("{completeness}", completeness.toFixed(1))
    .replace("{missing_count}", totalMissing.toString());

  return decision;
}

/**
 * Make decision for combined match (average of bidirectional)
 */
export function makeCombinedDecision(
  combinedScore: number,
  combinedCompleteness: number,
  appleAttributes: FruitAttributes,
  applePreferences: FruitPreferences,
  orangeAttributes: FruitAttributes,
  orangePreferences: FruitPreferences,
  mustHavesPassed?: boolean,
  mustHavesDetails?: { failed: Array<{ key: string; required: any; actual: any }> }
): MatchDecision {
  return makeMatchDecision(
    combinedScore,
    combinedCompleteness,
    orangeAttributes,  // From apple's perspective, orange is the candidate
    orangePreferences,
    appleAttributes,   // Apple is the seeker
    applePreferences,
    mustHavesPassed,
    mustHavesDetails
  );
}

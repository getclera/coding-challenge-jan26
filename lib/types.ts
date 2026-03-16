/**
 * Shared domain types for the fruit matchmaking system.
 *
 * This file is runtime-agnostic and can be imported from both
 * Deno (Supabase functions, scripts) and Node.js (Trigger.dev).
 */

// ============================================================================
// Core Fruit Types
// ============================================================================

export type FruitType = "apple" | "orange";

export type ShineFactor = "dull" | "neutral" | "shiny" | "extraShiny";

export interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: ShineFactor | null;
  hasChemicals: boolean | null;
}

export interface NumberRange {
  min?: number;
  max?: number;
}

export interface FruitPreferences {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: ShineFactor | ShineFactor[];
  hasChemicals?: boolean;
}

export interface Fruit {
  type: FruitType;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
}

// ============================================================================
// Matching Types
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
// Database Types
// ============================================================================

export interface SurrealResponse<T = unknown> {
  result: T;
  status: string;
  time: string;
}

export interface SurrealError {
  code: number;
  details: string;
  description: string;
  information: string;
}

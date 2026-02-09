/**
 * Frontend-specific types
 *
 * Types used by dashboard components for conversation display and matching UI.
 * Fruit domain types (FruitAttributes, FruitPreferences, etc.) live in the
 * shared backend source of truth: @shared/generateFruit
 */

import type { FruitAttributes, FruitPreferences } from "@shared/generateFruit";

// =============================================================================
// Conversation Types
// =============================================================================

export interface FruitCommunication {
  attributes: string;
  preferences: string;
}

export interface MatchInfo {
  id: string;
  attributes: FruitAttributes;
  mutualScore: number;
  confidence: number;
  scores: {
    appleToOrange?: number;
    orangeToApple?: number;
  };
}

export interface MatchNotification {
  fruitId: string;
  message: string;
}

export interface ConversationResponse {
  type: "apple" | "orange";
  id: string;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  communication: FruitCommunication;
  matching?: {
    totalCandidates: number;
    llmSummary: string;
    matchNotifications: MatchNotification[];
    topMatches: MatchInfo[];
  };
}

// =============================================================================
// Match Comparison Types
// =============================================================================

export type MatchStatus = "match" | "no_match" | "unknown" | "no_preference";

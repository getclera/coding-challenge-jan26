/**
 * API Client for Matchmaking Backend
 *
 * Connects to Supabase Edge Functions and SurrealDB
 */

import { Effect } from "effect";
import { fetchJson, fetchJsonWithRetry } from "./utils";

// =============================================================================
// TYPES - Matching Backend Response Structure
// =============================================================================

export interface DirectionalMetrics {
  score: number;
  completeness: number;
  evaluated: number;
}

export interface MatchScore {
  appleToOrange: DirectionalMetrics;
  orangeToApple: DirectionalMetrics;
  combined: {
    score: number;
    completeness: number;
  };
  // Legacy fields for compatibility
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  appleCompleteness: number;
  orangeCompleteness: number;
  matchConfidence: number;
}

export interface MatchDecision {
  action:
    | "STRONG_RECOMMEND"
    | "RECOMMEND"
    | "CAUTIOUS_RECOMMEND"
    | "MODERATE_MATCH"
    | "TENTATIVE"
    | "REQUEST_DATA"
    | "SOFT_REJECT"
    | "HOLD"
    | "REJECT";
  priority: number;
  stars: number;
  icon: string;
  showToUser: boolean;
  mustHavesPassed: boolean;
  dataRequest?: {
    needed: boolean;
    impact: "HIGH" | "MEDIUM" | "LOW";
    missingFields: {
      candidateAttributes: string[];
      seekerAttributes: string[];
    };
    promptTemplate: string;
    ctaButton: string;
  };
  recommendationTemplate: string;
}

export interface TopMatch {
  matchId?: string;
  orangeId?: string;
  orangeName?: string;
  appleId?: string;
  appleName?: string;
  score: MatchScore;
  decision: MatchDecision | null;
  announcement: string | null;
}

export interface EdgeFunctionResponse {
  success: boolean;
  apple?: {
    id: string;
    name: string;
    communication: {
      attributes: string;
      preferences: string;
    };
  };
  orange?: {
    id: string;
    name: string;
    communication: {
      attributes: string;
      preferences: string;
    };
  };
  topMatch: TopMatch | null;
  allMatches: Array<{
    rank: number;
    score: MatchScore;
    orangeId?: string;
    orangeName?: string;
    appleId?: string;
    appleName?: string;
    decision?: MatchDecision | null;
    announcement?: string | null;
  }>;
  totalCandidates: number;
  statistics?: Record<string, number>;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

// Using local Supabase - adjust if deployed
const EDGE_FUNCTION_BASE_URL = "http://127.0.0.1:54321/functions/v1";
const SURREALDB_URL = "http://127.0.0.1:8000/rpc";

// =============================================================================
// EDGE FUNCTION CALLS
// =============================================================================

/**
 * Generate a new apple and find matches
 */
export const generateNewApple = (): Effect.Effect<
  EdgeFunctionResponse,
  Error
> =>
  fetchJsonWithRetry<EdgeFunctionResponse>(
    `${EDGE_FUNCTION_BASE_URL}/get-incoming-apple`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }
  ).pipe(
    Effect.mapError((error) => new Error(`Failed to generate apple: ${error.message}`))
  );

/**
 * Generate a new orange and find matches
 */
export const generateNewOrange = (): Effect.Effect<
  EdgeFunctionResponse,
  Error
> =>
  fetchJsonWithRetry<EdgeFunctionResponse>(
    `${EDGE_FUNCTION_BASE_URL}/get-incoming-orange`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }
  ).pipe(
    Effect.mapError((error) => new Error(`Failed to generate orange: ${error.message}`))
  );

// =============================================================================
// SURREALDB QUERIES
// =============================================================================

export interface SurrealDBFruit {
  id: string;
  type: "apple" | "orange";
  name: string;
  verified: boolean;
  attributes: Record<string, unknown>;
  preferences: Record<string, unknown>;
  communication: {
    attributes: string | null;
    preferences: string | null;
  };
  createdAt: string;
}

export interface SurrealDBMatch {
  id: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  announcement: string;
  createdAt: string;
}

interface SurrealDBQueryResult<T> {
  result: T[];
}

/**
 * Query SurrealDB directly
 */
async function querySurrealDB<T>(query: string, vars?: Record<string, unknown>): Promise<T[]> {
  const response = await fetch(SURREALDB_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify({
      id: 1,
      method: "query",
      params: [query, vars],
    }),
  });

  if (!response.ok) {
    throw new Error(`SurrealDB query failed: ${response.statusText}`);
  }

  const data = await response.json();

  // SurrealDB returns results as nested arrays
  if (data.result && Array.isArray(data.result) && data.result.length > 0) {
    return data.result[0].result || [];
  }

  return [];
}

/**
 * Get all fruits from database
 */
export async function getAllFruits(): Promise<SurrealDBFruit[]> {
  try {
    return await querySurrealDB<SurrealDBFruit>(
      "SELECT * FROM fruit ORDER BY createdAt DESC"
    );
  } catch (error) {
    console.error("Failed to fetch fruits:", error);
    return [];
  }
}

/**
 * Get all matches from database
 */
export async function getAllMatches(): Promise<SurrealDBMatch[]> {
  try {
    return await querySurrealDB<SurrealDBMatch>(
      "SELECT * FROM match ORDER BY createdAt DESC"
    );
  } catch (error) {
    console.error("Failed to fetch matches:", error);
    return [];
  }
}

/**
 * Get fruits by type
 */
export async function getFruitsByType(type: "apple" | "orange"): Promise<SurrealDBFruit[]> {
  try {
    return await querySurrealDB<SurrealDBFruit>(
      "SELECT * FROM fruit WHERE type = $type ORDER BY createdAt DESC",
      { type }
    );
  } catch (error) {
    console.error(`Failed to fetch ${type}s:`, error);
    return [];
  }
}

/**
 * Get verified fruits only
 */
export async function getVerifiedFruits(): Promise<SurrealDBFruit[]> {
  try {
    return await querySurrealDB<SurrealDBFruit>(
      "SELECT * FROM fruit WHERE verified = true ORDER BY createdAt DESC"
    );
  } catch (error) {
    console.error("Failed to fetch verified fruits:", error);
    return [];
  }
}

/**
 * Get dashboard analytics
 */
export async function getDashboardAnalytics() {
  const [fruits, matches] = await Promise.all([
    getAllFruits(),
    getAllMatches(),
  ]);

  const apples = fruits.filter((f) => f.type === "apple");
  const oranges = fruits.filter((f) => f.type === "orange");
  const verifiedFruits = fruits.filter((f) => f.verified);

  return {
    totalApples: apples.length,
    totalOranges: oranges.length,
    totalMatches: matches.length,
    verifiedFruits: verifiedFruits.length,
    generatedFruits: fruits.length - verifiedFruits.length,
    fruits,
    matches,
  };
}

/**
 * SurrealDB Client Utility
 *
 * Provides connection management and helper functions for SurrealDB operations.
 * Uses HTTP API for compatibility with Deno edge functions.
 */

import Surreal from "surrealdb";

// =============================================================================
// Types
// =============================================================================

export interface SurrealConfig {
  url: string;
  namespace: string;
  database: string;
  username?: string;
  password?: string;
}

// =============================================================================
// Configuration
// =============================================================================

/**
 * Get SurrealDB configuration from environment variables
 */
export function getSurrealConfig(): SurrealConfig {
  return {
    url: Deno.env.get("SURREALDB_URL") || "http://127.0.0.1:8000",
    namespace: Deno.env.get("SURREALDB_NS") || "matchmaking",
    database: Deno.env.get("SURREALDB_DB") || "fruits",
    username: Deno.env.get("SURREALDB_USER") || "root",
    password: Deno.env.get("SURREALDB_PASS") || "root",
  };
}

// =============================================================================
// Connection Management
// =============================================================================

let dbInstance: Surreal | null = null;

/**
 * Get or create a SurrealDB connection
 */
export async function getDb(): Promise<Surreal> {
  if (dbInstance) {
    return dbInstance;
  }

  const config = getSurrealConfig();
  const db = new Surreal();

  await db.connect(config.url);

  if (config.username && config.password) {
    await db.signin({
      username: config.username,
      password: config.password,
    });
  }

  await db.use({
    namespace: config.namespace,
    database: config.database,
  });

  dbInstance = db;
  return db;
}

/**
 * Close the SurrealDB connection
 */
export async function closeDb(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
  }
}

// =============================================================================
// Database Schema Types
// =============================================================================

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

export interface RawCommunication {
  attributes_text: string;
  preferences_text: string;
}

export interface FruitRecord {
  id?: string;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  raw_communication?: RawCommunication;
  created_at?: string;
}

export interface MatchRecord {
  id?: string;
  apple: string;
  orange: string;
  score_apple_to_orange: number;
  score_orange_to_apple: number;
  mutual_score: number;
  violations: number;
  response_time_ms: number;
  created_at?: string;
}

export interface MetricsRecord {
  id?: string;
  total_matches: number;
  sum_scores: number;
  sum_squared_scores: number;
  sum_response_time_ms: number;
  violation_buckets: [number, number, number, number]; // 0, 1, 2, 3+ violations
  score_distribution: [number, number, number, number, number]; // 0-20, 20-40, 40-60, 60-80,
                                                                // 80-100%
  max_score: number;
}

// =============================================================================
// Database Operations
// =============================================================================

/**
 * Create a new apple record
 */
export async function createApple(
    apple: Omit<FruitRecord, "id" | "created_at">
): Promise<FruitRecord> {
  const db = await getDb();
  const result = await db.create("apple", {
    ...apple,
    created_at: new Date().toISOString(),
  });
  return Array.isArray(result) ? result[0] : result;
}

/**
 * Create a new orange record
 */
export async function createOrange(
    orange: Omit<FruitRecord, "id" | "created_at">
): Promise<FruitRecord> {
  const db = await getDb();
  const result = await db.create("orange", {
    ...orange,
    created_at: new Date().toISOString(),
  });
  return Array.isArray(result) ? result[0] : result;
}

/**
 * Get all apples
 */
export async function getAllApples(): Promise<FruitRecord[]> {
  const db = await getDb();
  return await db.select("apple");
}

/**
 * Get all oranges
 */
export async function getAllOranges(): Promise<FruitRecord[]> {
  const db = await getDb();
  return await db.select("orange");
}

/**
 * Create a match record
 */
export async function createMatch(
    match: Omit<MatchRecord, "id" | "created_at">
): Promise<MatchRecord> {
  const db = await getDb();
  const result = await db.create("match", {
    ...match,
    created_at: new Date().toISOString(),
  });
  return Array.isArray(result) ? result[0] : result;
}

/**
 * Get recent matches
 */
export async function getRecentMatches(limit: number = 10): Promise<MatchRecord[]> {
  const db = await getDb();
  const result = await db.query<[MatchRecord[]]>(
      `SELECT *
       FROM match
       ORDER BY created_at DESC LIMIT $limit`,
      {limit}
  );
  return result[0] || [];
}

/**
 * Get or initialize metrics for a fruit type
 */
export async function getMetrics(
    fruitType: "apples" | "oranges"
): Promise<MetricsRecord> {
  const db = await getDb();
  const id = `metrics:${fruitType}`;

  try {
    const result = await db.select<MetricsRecord>(id);
    if (result && !Array.isArray(result)) {
      return result;
    }
    if (Array.isArray(result) && result.length > 0) {
      return result[0];
    }
  } catch {
    // Record doesn't exist, create it
  }

  // Initialize metrics
  const initialMetrics: MetricsRecord = {
    total_matches: 0,
    sum_scores: 0,
    sum_squared_scores: 0,
    sum_response_time_ms: 0,
    violation_buckets: [0, 0, 0, 0],
    score_distribution: [0, 0, 0, 0, 0],
    max_score: 0,
  };

  const created = await db.create(id, initialMetrics);
  return Array.isArray(created) ? created[0] : created;
}

/**
 * Update metrics after a match
 */
export async function updateMetrics(
    fruitType: "apples" | "oranges",
    score: number,
    responseTimeMs: number,
    violations: number
): Promise<void> {
  const db = await getDb();
  const id = `metrics:${fruitType}`;

  // Get current metrics
  const current = await getMetrics(fruitType);

  // Calculate new values
  const newTotalMatches = current.total_matches + 1;
  const newSumScores = current.sum_scores + score;
  const newSumSquaredScores = current.sum_squared_scores + score * score;
  const newSumResponseTime = current.sum_response_time_ms + responseTimeMs;

  // Update violation buckets
  const newViolationBuckets: [number, number, number, number] = [...current.violation_buckets];
  const bucketIndex = Math.min(violations, 3);
  newViolationBuckets[bucketIndex]++;

  // Update score distribution
  const newScoreDistribution: [number, number, number, number, number] = [...current.score_distribution];
  let scoreIndex = 0;
  if (score >= 0.8) {
    scoreIndex = 4;
  } else if (score >= 0.6) {
    scoreIndex = 3;
  } else if (score >= 0.4) {
    scoreIndex = 2;
  } else if (score >= 0.2) {
    scoreIndex = 1;
  } else {
    scoreIndex = 0;
  }
  newScoreDistribution[scoreIndex]++;

  // Update max score
  const newMaxScore = Math.max(current.max_score, score);

  await db.merge(id, {
    total_matches: newTotalMatches,
    sum_scores: newSumScores,
    sum_squared_scores: newSumSquaredScores,
    sum_response_time_ms: newSumResponseTime,
    violation_buckets: newViolationBuckets,
    score_distribution: newScoreDistribution,
    max_score: newMaxScore,
  });
}

/**
 * Get counts of apples and oranges
 */
export async function getFruitCounts(): Promise<{ apples: number; oranges: number }> {
  const db = await getDb();

  const appleResult = await db.query<[{ count: number }[]]>(
      "SELECT count() as count FROM apple GROUP ALL"
  );
  const orangeResult = await db.query<[{ count: number }[]]>(
      "SELECT count() as count FROM orange GROUP ALL"
  );

  return {
    apples: appleResult[0]?.[0]?.count || 0,
    oranges: orangeResult[0]?.[0]?.count || 0,
  };
}

/**
 * Get total match count
 */
export async function getMatchCount(): Promise<number> {
  const db = await getDb();
  const result = await db.query<[{ count: number }[]]>(
      "SELECT count() as count FROM match GROUP ALL"
  );
  return result[0]?.[0]?.count || 0;
}

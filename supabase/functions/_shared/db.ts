/**
 * SurrealDB Database Helper
 *
 * Shared database connection and query utilities for edge functions
 */

import { Surreal } from "jsr:@surrealdb/surrealdb";

// Database configuration
const DB_CONFIG = {
  url: Deno.env.get("SURREALDB_URL") || "http://127.0.0.1:8000/rpc",
  user: Deno.env.get("SURREALDB_USER") || "root",
  pass: Deno.env.get("SURREALDB_PASS") || "root",
  namespace: Deno.env.get("SURREALDB_NS") || "matchmaking",
  database: Deno.env.get("SURREALDB_DB") || "fruits",
};

// ============================================================================
// Types
// ============================================================================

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

// Individual preference types (for type safety)
export interface PreferenceAttributes {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: ShineFactor | ShineFactor[];
  hasChemicals?: boolean;
}

export interface FruitPreferences {
  mustHaves: PreferenceAttributes;   // Deal-breakers (null = FAIL)
  niceToHaves: PreferenceAttributes; // Preferences (null = 0.5 neutral)
}

export interface StoredFruit {
  id: string;
  type: "apple" | "orange";
  verified: boolean;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  communication: {
    attributes: string;
    preferences: string;
  } | null;
  createdAt: Date;
}

export interface Match {
  id?: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  appleToOrangeCompleteness?: number;
  orangeToAppleCompleteness?: number;
  combinedCompleteness?: number;
  announcement: string | null;
  createdAt: Date;
}

// ============================================================================
// Database Connection
// ============================================================================

/**
 * Create and initialize a SurrealDB connection
 */
export async function getDB(): Promise<Surreal> {
  const db = new Surreal();

  try {
    // Connect to database
    await db.connect(DB_CONFIG.url, {
      versionCheck: false, // Bypass version check for SurrealDB 3.x
    });

    // Authenticate
    await db.signin({
      username: DB_CONFIG.user,
      password: DB_CONFIG.pass,
    });

    // Use namespace and database
    await db.use({
      namespace: DB_CONFIG.namespace,
      database: DB_CONFIG.database,
    });

    return db;
  } catch (error) {
    console.error("Failed to connect to SurrealDB:", error);
    throw error;
  }
}

// ============================================================================
// Fruit Queries
// ============================================================================

/**
 * Create a new fruit in the database
 */
export async function createFruit(
  db: Surreal,
  fruit: Omit<StoredFruit, "id" | "createdAt">
): Promise<StoredFruit> {
  const created = await db.create("fruit", {
    ...fruit,
    createdAt: new Date(),
  });

  // db.create returns an array in some versions
  const result = Array.isArray(created) ? created[0] : created;
  return result as unknown as StoredFruit;
}

/**
 * Get all fruits of a specific type
 */
export async function getFruitsByType(
  db: Surreal,
  type: "apple" | "orange"
): Promise<StoredFruit[]> {
  const results = await db.query<StoredFruit[][]>(
    "SELECT * FROM fruit WHERE type = $type",
    { type }
  );

  return results[0] || [];
}

/**
 * Get a fruit by ID
 */
export async function getFruitById(
  db: Surreal,
  id: string
): Promise<StoredFruit | null> {
  // Use query with type::thing to convert string to RecordId
  const results = await db.query<StoredFruit[][]>(
    "SELECT * FROM type::thing($table, $id)",
    { table: "fruit", id: id.replace("fruit:", "") }
  );
  const fruits = results[0] || [];
  return fruits[0] || null;
}

/**
 * Get all verified fruits of a specific type
 */
export async function getVerifiedFruitsByType(
  db: Surreal,
  type: "apple" | "orange"
): Promise<StoredFruit[]> {
  const results = await db.query<StoredFruit[][]>(
    "SELECT * FROM fruit WHERE type = $type AND verified = true",
    { type }
  );

  return results[0] || [];
}

/**
 * Count fruits by type
 */
export async function countFruitsByType(
  db: Surreal
): Promise<{ apples: number; oranges: number }> {
  const applesResults = await db.query<Array<{ count: number }[]>>(
    "SELECT count() FROM fruit WHERE type = 'apple' GROUP ALL"
  );
  const orangesResults = await db.query<Array<{ count: number }[]>>(
    "SELECT count() FROM fruit WHERE type = 'orange' GROUP ALL"
  );

  const apples = applesResults[0] || [];
  const oranges = orangesResults[0] || [];

  return {
    apples: apples[0]?.count || 0,
    oranges: oranges[0]?.count || 0,
  };
}

// ============================================================================
// Match Queries
// ============================================================================

/**
 * Check if a match already exists between two fruits
 */
export async function matchExists(
  db: Surreal,
  appleId: string,
  orangeId: string
): Promise<boolean> {
  const results = await db.query<Match[][]>(
    "SELECT * FROM match WHERE appleId = $appleId AND orangeId = $orangeId LIMIT 1",
    { appleId, orangeId }
  );

  const matches = results[0] || [];
  return matches.length > 0;
}

/**
 * Create a new match in the database
 * Checks for duplicates before creating
 */
export async function createMatch(
  db: Surreal,
  match: Omit<Match, "id" | "createdAt">
): Promise<Match | null> {
  // Check if match already exists
  const exists = await matchExists(db, match.appleId, match.orangeId);
  if (exists) {
    console.log(`⏭️ Match already exists: ${match.appleId} ↔ ${match.orangeId}`);
    return null;
  }

  const created = await db.create("match", {
    ...match,
    createdAt: new Date(),
  });

  // db.create returns an array in some versions
  const result = Array.isArray(created) ? created[0] : created;
  return result as unknown as Match;
}

/**
 * Get all matches
 */
export async function getAllMatches(db: Surreal): Promise<Match[]> {
  const results = await db.query<Match[][]>("SELECT * FROM match");
  return results[0] || [];
}

/**
 * Get matches for a specific fruit
 */
export async function getMatchesForFruit(
  db: Surreal,
  fruitId: string
): Promise<Match[]> {
  const results = await db.query<Match[][]>(
    "SELECT * FROM match WHERE appleId = $fruitId OR orangeId = $fruitId",
    { fruitId }
  );

  return results[0] || [];
}

/**
 * Count total matches
 */
export async function countMatches(db: Surreal): Promise<number> {
  const results = await db.query<Array<{ count: number }[]>>(
    "SELECT count() FROM match GROUP ALL"
  );

  const result = results[0] || [];
  return result[0]?.count || 0;
}

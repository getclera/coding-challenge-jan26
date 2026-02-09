/**
 * SurrealDB Client for Edge Functions (Deno runtime)
 *
 * Thin wrapper around the shared query factory that reads Deno env vars
 * and adds Edge-Function-specific helpers (store fruit, store match, etc.).
 */

import type { Fruit } from "./generateFruit.ts";
import {
  createSurrealQuery,
  type SurrealResponse,
  type StoredFruit,
  type StoredMatch,
  type MatchInput,
} from "./surrealdb.types.ts";

// Re-export shared types so existing consumers keep working
export type { SurrealResponse, StoredFruit, StoredMatch, MatchInput };

// =============================================================================
// Configuration
// =============================================================================

function getRequiredEnv(key: string): string {
  const value = Deno.env.get(key);
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. ` +
      `Ensure your .env file is loaded (see .env.example).`,
    );
  }
  return value;
}

export const query = createSurrealQuery({
  url: getRequiredEnv("SURREAL_URL"),
  ns: getRequiredEnv("SURREAL_NS"),
  db: getRequiredEnv("SURREAL_DB"),
  user: getRequiredEnv("SURREAL_USER"),
  pass: getRequiredEnv("SURREAL_PASS"),
});

// =============================================================================
// Fruit helpers
// =============================================================================

/**
 * Store a new fruit in the database.
 */
export async function storeFruit(fruit: Fruit): Promise<StoredFruit> {
  const table = fruit.type; // "apple" or "orange"

  const sql = `
    CREATE ${table} CONTENT {
      attributes: ${JSON.stringify(fruit.attributes)},
      preferences: ${JSON.stringify(fruit.preferences)},
      created_at: time::now()
    };
  `;

  const results = await query<StoredFruit[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to store ${table}: ${JSON.stringify(results[0])}`);
  }

  const stored = results[0]?.result?.[0];
  if (!stored) {
    throw new Error(`No result returned when storing ${table}`);
  }

  return stored;
}

/** Get all fruits of a specific type. */
export async function getAllFruits(type: "apple" | "orange"): Promise<StoredFruit[]> {
  const sql = `SELECT * FROM ${type};`;
  const results = await query<StoredFruit[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to get ${type}s: ${JSON.stringify(results[0])}`);
  }

  return results[0]?.result || [];
}

/** Get a single fruit by its SurrealDB record ID (e.g. `apple:abc123`). */
export async function getFruitById(id: string): Promise<StoredFruit | null> {
  const sql = `SELECT * FROM ${id};`;
  const results = await query<StoredFruit[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to get fruit: ${JSON.stringify(results[0])}`);
  }

  return results[0]?.result?.[0] || null;
}

// =============================================================================
// Match helpers
// =============================================================================

/** Store a single match as a graph edge. */
export async function storeMatch(match: MatchInput): Promise<StoredMatch> {
  const sql = `
    RELATE ${match.appleId}->matched_with->${match.orangeId} CONTENT {
      apple_to_orange_score: ${match.appleToOrangeScore},
      orange_to_apple_score: ${match.orangeToAppleScore},
      mutual_score: ${match.mutualScore},
      confidence: ${match.confidence},
      created_at: time::now()
    };
  `;

  const results = await query<StoredMatch[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to store match: ${JSON.stringify(results[0])}`);
  }

  const stored = results[0]?.result?.[0];
  if (!stored) {
    throw new Error(`No result returned when storing match`);
  }

  return stored;
}

/** Store multiple matches in a single transaction. */
export async function storeMatches(matches: MatchInput[]): Promise<StoredMatch[]> {
  if (matches.length === 0) return [];

  const statements = matches.map(match => `
    RELATE ${match.appleId}->matched_with->${match.orangeId} CONTENT {
      apple_to_orange_score: ${match.appleToOrangeScore},
      orange_to_apple_score: ${match.orangeToAppleScore},
      mutual_score: ${match.mutualScore},
      confidence: ${match.confidence},
      created_at: time::now()
    };
  `).join("\n");

  const sql = `BEGIN TRANSACTION;\n${statements}\nCOMMIT TRANSACTION;`;

  const results = await query<StoredMatch[]>(sql);

  const storedMatches: StoredMatch[] = [];
  for (const result of results) {
    if (result.status === "OK" && Array.isArray(result.result) && result.result.length > 0) {
      storedMatches.push(...result.result);
    }
  }

  return storedMatches;
}

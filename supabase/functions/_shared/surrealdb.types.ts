/**
 * Shared SurrealDB Types & Core Query Factory
 *
 * Common type definitions and the shared query function used by both the
 * Deno (Edge Functions) and Node.js (Next.js) SurrealDB clients.
 *
 */

import type { FruitAttributes, FruitPreferences } from "./generateFruit.ts";

// =============================================================================
// Response envelope returned by SurrealDB's /sql endpoint
// =============================================================================

export interface SurrealResponse<T = unknown> {
  result: T;
  status: "OK" | "ERR";
  time: string;
}

// =============================================================================
// Stored records
// =============================================================================

export interface StoredFruit {
  id: string;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  created_at: string;
}

/** A graph edge created by RELATE apple->matched_with->orange */
export interface StoredMatch {
  id: string;
  in: string; // apple ID
  out: string; // orange ID
  apple_to_orange_score: number;
  orange_to_apple_score: number;
  mutual_score: number;
  confidence: number;
  created_at: string;
}

// =============================================================================
// Input types for write operations
// =============================================================================

export interface MatchInput {
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  confidence: number;
}

// =============================================================================
// Shared query factory
// =============================================================================

export interface SurrealConfig {
  url: string;
  ns: string;
  db: string;
  user: string;
  pass: string;
  /** Extra options merged into every fetch call (e.g. `{ cache: "no-store" }` for Next.js). */
  fetchOptions?: RequestInit;
}

/**
 * Create a typed query function bound to a specific SurrealDB connection.
 *
 * Each runtime (Deno / Node) reads its own env vars and passes them in;
 * everything else — the fetch call, auth header, error handling — is shared.
 */
export function createSurrealQuery(config: SurrealConfig) {
  const { url, ns, db, user, pass, fetchOptions } = config;

  return async function query<T = unknown>(
    sql: string,
  ): Promise<SurrealResponse<T>[]> {
    const response = await fetch(`${url}/sql`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "surreal-ns": ns,
        "surreal-db": db,
        Authorization: "Basic " + btoa(`${user}:${pass}`),
      },
      body: sql,
      ...fetchOptions,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`SurrealDB error: ${response.status} - ${text}`);
    }

    return response.json();
  };
}

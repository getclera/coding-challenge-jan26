/**
 * SurrealDB Client for Next.js Server Components (Node.js runtime)
 *
 * Thin wrapper around the shared query factory that reads Node env vars,
 * adds Next.js-specific fetch options (`cache: "no-store"`), and provides
 * Effect-based helpers used by the dashboard loader.
 *
 * Only use this in Server Components, Route Handlers, or Server Actions.
 */

import { Effect, pipe } from "effect";
import {
  createSurrealQuery,
  type SurrealResponse,
  type StoredFruit,
  type StoredMatch,
} from "@shared/surrealdb.types";

import type {
  FruitAttributes,
  FruitPreferences,
  ShineFactor,
  NumberRange,
} from "@shared/generateFruit";

// Re-export so existing consumers (charts, loader, etc.) don't break
export type { FruitAttributes, FruitPreferences, ShineFactor, NumberRange };
export type { SurrealResponse, StoredFruit };

/** @deprecated Use StoredMatch instead — kept as alias for backward compat */
export type MatchResult = StoredMatch;

// =============================================================================
// Shared query function, configured for this runtime
// =============================================================================

export const query = createSurrealQuery({
  url: process.env.SURREAL_URL!,
  ns: process.env.SURREAL_NS!,
  db: process.env.SURREAL_DB!,
  user: process.env.SURREAL_USER!,
  pass: process.env.SURREAL_PASS!,
  fetchOptions: { cache: "no-store" },
});

// =============================================================================
// EFFECT ERROR TYPES
// =============================================================================

/** Network or connection failure when reaching SurrealDB */
export class SurrealConnectionError {
  readonly _tag = "SurrealConnectionError";
  constructor(readonly message: string) {}
}

/** SurrealDB processed the request but returned an error */
export class SurrealQueryError {
  readonly _tag = "SurrealQueryError";
  constructor(
    readonly sql: string,
    readonly message: string,
  ) {}
}

export type SurrealError = SurrealConnectionError | SurrealQueryError;

// =============================================================================
// EFFECT QUERY — wraps the shared `query` with typed Effect error handling
// =============================================================================

/**
 * Execute a query against SurrealDB, returning an Effect with typed errors.
 * Delegates to the shared `query` function under the hood.
 */
export function queryEffect<T>(sql: string): Effect.Effect<T, SurrealError> {
  return pipe(
    Effect.tryPromise({
      try: () => query<T>(sql),
      catch: (error) =>
        new SurrealConnectionError(
          error instanceof Error ? error.message : "Connection failed",
        ),
    }),
    Effect.flatMap((results) => {
      if (results[0]?.status === "ERR") {
        return Effect.fail(
          new SurrealQueryError(sql, JSON.stringify(results[0])),
        );
      }
      return Effect.succeed(results[0]?.result as T);
    }),
  );
}

// =============================================================================
// PROMISE-BASED HELPERS (for ad-hoc use)
// =============================================================================

/** Get all fruits of a specific type */
export async function getAllFruits(
  type: "apple" | "orange",
): Promise<StoredFruit[]> {
  const sql = `SELECT * FROM ${type};`;
  const results = await query<StoredFruit[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to get ${type}s: ${JSON.stringify(results[0])}`);
  }

  return results[0]?.result || [];
}

/** Get all matches from the graph edge table */
export async function getAllMatches(): Promise<MatchResult[]> {
  const sql = `SELECT * FROM matched_with ORDER BY created_at DESC;`;
  const results = await query<MatchResult[]>(sql);

  if (results[0]?.status === "ERR") {
    throw new Error(`Failed to get matches: ${JSON.stringify(results[0])}`);
  }

  return results[0]?.result || [];
}

// =============================================================================
// EFFECT-BASED HELPERS (used by dashboard loader)
// =============================================================================

/** Count fruits of a given type */
export const countFruits = (type: "apple" | "orange") =>
  pipe(
    queryEffect<{ count: number }[]>(
      `SELECT count() FROM ${type} GROUP ALL;`,
    ),
    Effect.map((rows) => rows?.[0]?.count ?? 0),
  );

/** Count total match records */
export const countMatches = () =>
  pipe(
    queryEffect<{ count: number }[]>(
      `SELECT count() FROM matched_with GROUP ALL;`,
    ),
    Effect.map((rows) => rows?.[0]?.count ?? 0),
  );

/** Count unique fruits that have been matched at least once */
export const countMatchedFruits = () =>
  Effect.all(
    {
      apples: pipe(
        queryEffect<number>(
          `RETURN count(array::distinct((SELECT VALUE in FROM matched_with)));`,
        ),
        Effect.map((n) => (n ?? 0) as number),
      ),
      oranges: pipe(
        queryEffect<number>(
          `RETURN count(array::distinct((SELECT VALUE out FROM matched_with)));`,
        ),
        Effect.map((n) => (n ?? 0) as number),
      ),
    },
    { concurrency: "unbounded" },
  );

/** Get recent matches */
export const getRecentMatches = (limit = 10) =>
  pipe(
    queryEffect<MatchResult[]>(
      `SELECT * FROM matched_with ORDER BY created_at DESC LIMIT ${limit};`,
    ),
    Effect.map((rows) => rows ?? []),
  );

/** Get all match scores for analytics */
export const getMatchScores = () =>
  pipe(
    queryEffect<
      {
        mutual_score: number;
        apple_to_orange_score: number;
        orange_to_apple_score: number;
        confidence: number;
      }[]
    >(
      `SELECT mutual_score, apple_to_orange_score, orange_to_apple_score, confidence FROM matched_with;`,
    ),
    Effect.map((rows) => rows ?? []),
  );

/** Get unmatched fruits — fruits with zero match records */
export const getUnmatchedFruits = () =>
  Effect.all(
    {
      apples: pipe(
        queryEffect<StoredFruit[]>(
          `SELECT * FROM apple WHERE id NOT IN (SELECT VALUE in FROM matched_with);`,
        ),
        Effect.map((rows) => rows ?? []),
      ),
      oranges: pipe(
        queryEffect<StoredFruit[]>(
          `SELECT * FROM orange WHERE id NOT IN (SELECT VALUE out FROM matched_with);`,
        ),
        Effect.map((rows) => rows ?? []),
      ),
    },
    { concurrency: "unbounded" },
  );

/** Get all fruits' preferences for analytics */
export const getAllPreferences = () =>
  Effect.all(
    {
      apples: pipe(
        queryEffect<{ preferences: FruitPreferences }[]>(
          "SELECT preferences FROM apple;",
        ),
        Effect.map((rows) => (rows ?? []).map((r) => r.preferences)),
      ),
      oranges: pipe(
        queryEffect<{ preferences: FruitPreferences }[]>(
          "SELECT preferences FROM orange;",
        ),
        Effect.map((rows) => (rows ?? []).map((r) => r.preferences)),
      ),
    },
    { concurrency: "unbounded" },
  );

/** Get all fruits' attributes for analytics */
export const getAllAttributes = () =>
  Effect.all(
    {
      apples: pipe(
        queryEffect<{ attributes: FruitAttributes }[]>(
          "SELECT attributes FROM apple;",
        ),
        Effect.map((rows) => (rows ?? []).map((r) => r.attributes)),
      ),
      oranges: pipe(
        queryEffect<{ attributes: FruitAttributes }[]>(
          "SELECT attributes FROM orange;",
        ),
        Effect.map((rows) => (rows ?? []).map((r) => r.attributes)),
      ),
    },
    { concurrency: "unbounded" },
  );

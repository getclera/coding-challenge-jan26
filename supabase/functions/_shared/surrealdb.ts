/**
 * SurrealDB HTTP Client Helper
 *
 * Lightweight wrapper around SurrealDB's HTTP REST API for use in
 * Supabase Edge Functions and standalone Deno scripts.
 */

// ============================================================================
// Configuration
// ============================================================================

const SURREAL_URL = Deno.env.get("SURREAL_URL") ?? "http://localhost:8000";
const SURREAL_USER = Deno.env.get("SURREAL_USER") ?? "root";
const SURREAL_PASS = Deno.env.get("SURREAL_PASS") ?? "root";
const SURREAL_NS = Deno.env.get("SURREAL_NS") ?? "matchmaking";
const SURREAL_DB = Deno.env.get("SURREAL_DB") ?? "main";

// ============================================================================
// Types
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

// ============================================================================
// Client
// ============================================================================

/**
 * Executes a SurrealQL query via the HTTP REST API.
 *
 * @param sql - SurrealQL query string (can contain multiple statements separated by `;`)
 * @param vars - Optional variables to bind into the query
 * @returns Array of SurrealResponse objects, one per statement
 *
 * @example
 * ```ts
 * const results = await querySurreal("SELECT * FROM apple LIMIT 5;");
 * console.log(results[0].result);
 * ```
 */
export async function querySurreal<T = unknown>(
  sql: string,
  vars?: Record<string, unknown>,
): Promise<SurrealResponse<T>[]> {
  const credentials = btoa(`${SURREAL_USER}:${SURREAL_PASS}`);

  const headers: Record<string, string> = {
    "Accept": "application/json",
    "Authorization": `Basic ${credentials}`,
    "surreal-ns": SURREAL_NS,
    "surreal-db": SURREAL_DB,
  };

  // Use /sql endpoint for plain SurrealQL, or /key endpoint for vars
  let url = `${SURREAL_URL}/sql`;
  let body: string;

  if (vars && Object.keys(vars).length > 0) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ query: sql, variables: vars });
    url = `${SURREAL_URL}/sql`;
    // SurrealDB v2 accepts variables as JSON body with query
    // Fall back to string interpolation if needed
    body = sql;
    // Bind variables by prepending LET statements
    const letStatements = Object.entries(vars)
      .map(([key, value]) => `LET $${key} = ${JSON.stringify(value)};`)
      .join("\n");
    body = `${letStatements}\n${sql}`;
  } else {
    body = sql;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `SurrealDB query failed (${response.status}): ${errorText}`,
    );
  }

  const data = await response.json();
  return data as SurrealResponse<T>[];
}

/**
 * Convenience wrapper to execute a query and return the first result set.
 */
export async function querySurrealOne<T = unknown>(
  sql: string,
  vars?: Record<string, unknown>,
): Promise<T> {
  const results = await querySurreal<T>(sql, vars);
  if (results.length === 0) {
    throw new Error("SurrealDB returned no results");
  }
  if (results[0].status !== "OK") {
    throw new Error(
      `SurrealDB query error: ${JSON.stringify(results[0])}`,
    );
  }
  return results[0].result;
}

// ============================================================================
// Schema Initialization
// ============================================================================

/**
 * Defines the SurrealDB schema for the matchmaking system.
 * Idempotent — drops and recreates tables each time.
 */
export async function initSchema(): Promise<void> {
  // Drop existing tables first (safe — data is cleared separately)
  await querySurreal(`
    REMOVE TABLE IF EXISTS apple;
    REMOVE TABLE IF EXISTS orange;
    REMOVE TABLE IF EXISTS matched;
  `);

  // Define apple table
  await querySurreal(`
    DEFINE TABLE apple SCHEMAFULL;
    DEFINE FIELD type ON apple TYPE string;
    DEFINE FIELD attributes ON apple FLEXIBLE TYPE object;
    DEFINE FIELD preferences ON apple FLEXIBLE TYPE object;
    DEFINE FIELD communication ON apple FLEXIBLE TYPE option<object>;
    DEFINE FIELD created_at ON apple TYPE datetime DEFAULT time::now();
  `);

  // Define orange table (mirrors apple)
  await querySurreal(`
    DEFINE TABLE orange SCHEMAFULL;
    DEFINE FIELD type ON orange TYPE string;
    DEFINE FIELD attributes ON orange FLEXIBLE TYPE object;
    DEFINE FIELD preferences ON orange FLEXIBLE TYPE object;
    DEFINE FIELD communication ON orange FLEXIBLE TYPE option<object>;
    DEFINE FIELD created_at ON orange TYPE datetime DEFAULT time::now();
  `);

  // Define matched table (graph edge — must be TYPE RELATION for RELATE)
  await querySurreal(`
    DEFINE TABLE matched TYPE RELATION SCHEMAFULL;
    DEFINE FIELD in ON matched TYPE record;
    DEFINE FIELD out ON matched TYPE record;
    DEFINE FIELD apple_to_orange_score ON matched TYPE float;
    DEFINE FIELD orange_to_apple_score ON matched TYPE float;
    DEFINE FIELD mutual_score ON matched TYPE float;
    DEFINE FIELD llm_response ON matched TYPE option<string>;
    DEFINE FIELD created_at ON matched TYPE datetime DEFAULT time::now();
  `);

  console.log("✅ SurrealDB schema initialized");
}

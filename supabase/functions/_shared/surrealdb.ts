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

import type { SurrealResponse, SurrealError } from "../../../lib/types.ts";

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
  const url = `${SURREAL_URL}/sql`;
  let body: string;

  if (vars && Object.keys(vars).length > 0) {
    headers["Content-Type"] = "application/json";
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


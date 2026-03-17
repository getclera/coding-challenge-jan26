/**
 * SurrealDB HTTP client for the Trigger.dev (Node.js) runtime.
 *
 * This mirrors the Deno client used in Supabase functions but uses
 * process.env and Node's Buffer for credentials.
 */

const SURREAL_URL = process.env.SURREAL_URL ?? "http://localhost:8000";
const SURREAL_USER = process.env.SURREAL_USER ?? "root";
const SURREAL_PASS = process.env.SURREAL_PASS ?? "root";
const SURREAL_NS = process.env.SURREAL_NS ?? "matchmaking";
const SURREAL_DB = process.env.SURREAL_DB ?? "main";

import type { SurrealResponse } from "../../lib/types.ts";

export async function querySurreal<T = unknown>(
  sql: string,
  vars?: Record<string, unknown>,
): Promise<SurrealResponse<T>[]> {
  const credentials = Buffer.from(`${SURREAL_USER}:${SURREAL_PASS}`).toString(
    "base64",
  );

  const headers: Record<string, string> = {
    "Accept": "application/json",
    "Authorization": `Basic ${credentials}`,
    "surreal-ns": SURREAL_NS,
    "surreal-db": SURREAL_DB,
  };

  let body: string;
  if (vars && Object.keys(vars).length > 0) {
    const letStatements = Object.entries(vars)
      .map(([key, value]) => `LET $${key} = ${JSON.stringify(value)};`)
      .join("\n");
    body = `${letStatements}\n${sql}`;
  } else {
    body = sql;
  }

  const response = await fetch(`${SURREAL_URL}/sql`, {
    method: "POST",
    headers,
    body,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`SurrealDB query failed (${response.status}): ${errorText}`);
  }

  return (await response.json()) as SurrealResponse<T>[];
}
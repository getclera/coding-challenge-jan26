function getEnv(key: string): string | undefined {
  try {
    return (globalThis as any).Deno?.env?.get(key);
  } catch {
    return (globalThis as any).process?.env?.[key];
  }
}

const SURREAL_URL = getEnv("SURREALDB_URL") ?? "http://localhost:8000";
const SURREAL_NS = "matchmaking";
const SURREAL_DB = "matchmaking";
const SURREAL_USER = "root";
const SURREAL_PASS = "root";

export interface SurrealResult<T = unknown> {
  time: string;
  status: string;
  result: T;
}

export async function surrealQuery<T = unknown>(
  sql: string
): Promise<SurrealResult<T>[]> {
  const response = await fetch(`${SURREAL_URL}/sql`, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "surreal-ns": SURREAL_NS,
      "surreal-db": SURREAL_DB,
      "Authorization": `Basic ${btoa(`${SURREAL_USER}:${SURREAL_PASS}`)}`,
    },
    body: sql,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SurrealDB query failed (${response.status}): ${text}`);
  }

  return response.json();
}

export async function initDatabase(): Promise<void> {
  const response = await fetch(`${SURREAL_URL}/sql`, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "Authorization": `Basic ${btoa(`${SURREAL_USER}:${SURREAL_PASS}`)}`,
    },
    body: `DEFINE NAMESPACE IF NOT EXISTS ${SURREAL_NS}; USE NS ${SURREAL_NS}; DEFINE DATABASE IF NOT EXISTS ${SURREAL_DB};`,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SurrealDB init failed (${response.status}): ${text}`);
  }
}

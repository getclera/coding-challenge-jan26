// Edge functions run in Docker, so localhost would be the container: default to the host.
import { StringRecordId, Surreal } from "npm:surrealdb@2.2.2";
import type { Fruit, FruitType } from "./generateFruit.ts";
import type { Importance } from "./importance.ts";
import type { WrittenMessages } from "./messages.ts";
import type { MetricsFruit } from "./metrics.ts";
import type { Match } from "./score.ts";

const NAMESPACE = "matchmaking";
const DATABASE = "matchmaking";

let connection: Promise<Surreal> | null = null;

// One connection per worker; reset on failure so the next request retries.
export function getDb(): Promise<Surreal> {
  connection ??= connect().catch((err) => {
    connection = null;
    throw err;
  });
  return connection;
}

async function connect(): Promise<Surreal> {
  const db = new Surreal();
  await db.connect(Deno.env.get("SURREAL_URL") ?? "http://host.docker.internal:8000", {
    namespace: NAMESPACE,
    database: DATABASE,
    authentication: {
      username: Deno.env.get("SURREAL_USER") ?? "root",
      password: Deno.env.get("SURREAL_PASS") ?? "root",
    },
  });
  return db;
}

export interface StoredFruit extends Fruit {
  id: string;
  importance?: Importance;
  picks?: number;
}

// Saves the new fruit and returns the other basket, in one round trip.
export async function saveFruitAndGetCandidates(
  fruit: Fruit,
  said: { attributes: string; preferences: string },
  importance: Importance,
): Promise<{ id: string; candidates: StoredFruit[] }> {
  const db = await getDb();
  const otherType: FruitType = fruit.type === "apple" ? "orange" : "apple";
  const [[saved], candidates] = await db
    .query<[{ id: string }[], StoredFruit[]]>(
      `CREATE fruit CONTENT $fruit RETURN id;
       SELECT id, type, attributes, preferences, importance,
         -- picks: how many top-3 lists from this side already include the candidate
         count(->match[WHERE initiated_by = $newType]) + count(<-match[WHERE initiated_by = $newType]) AS picks
       FROM fruit WHERE type = $otherType;`,
      { fruit: { ...fruit, said, importance }, otherType, newType: fruit.type },
    )
    .json();
  return { id: saved.id, candidates };
}

// Edges always go apple -> match -> orange, whichever side arrived.
export async function saveMatches(
  newcomer: { id: string; type: FruitType },
  matches: Match[],
  messages: WrittenMessages,
): Promise<void> {
  const db = await getDb();
  const newcomerIsApple = newcomer.type === "apple";
  const toNewcomer = new Map(messages.toNewcomer.matches.map((m) => [m.candidateId, m.why]));
  const toMatch = new Map(messages.toMatches.map((m) => [m.candidateId, m.message]));
  const edges = matches.map((m, i) => {
    const appleSide = newcomerIsApple ? m.newcomerSide : m.candidateSide;
    const orangeSide = newcomerIsApple ? m.candidateSide : m.newcomerSide;
    return {
      in: new StringRecordId(newcomerIsApple ? newcomer.id : m.candidateId),
      out: new StringRecordId(newcomerIsApple ? m.candidateId : newcomer.id),
      apple_to_orange: appleSide.score,
      orange_to_apple: orangeSide.score,
      mutual: m.mutual,
      rank: i + 1,
      initiated_by: newcomer.type,
      breakdown: { apple: appleSide.details, orange: orangeSide.details },
      message_to_newcomer: toNewcomer.get(m.candidateId),
      message_to_match: toMatch.get(m.candidateId),
      message_source: messages.source,
    };
  });
  const reply = {
    intro: messages.toNewcomer.intro,
    source: messages.source,
    attempts: messages.attempts, // 0 = LLM not called
    ...(messages.fallbackReason ? { fallback_reason: messages.fallbackReason } : {}),
  };
  await db.query(
    `BEGIN TRANSACTION;
     UPDATE $newcomer SET reply = $reply;
     ${edges.length > 0 ? "INSERT RELATION INTO match $edges;" : ""}
     COMMIT TRANSACTION;`,
    { newcomer: new StringRecordId(newcomer.id), reply, edges },
  );
}

export async function loadMetricsData(): Promise<{ fruits: MetricsFruit[]; storedMatches: number }> {
  const db = await getDb();
  const [fruits, counted] = await db
    .query<[MetricsFruit[], { count: number }[]]>(
      `SELECT id, type, seed, attributes, preferences, importance, reply FROM fruit;
       SELECT count() FROM match GROUP ALL;`,
    )
    .json();
  return { fruits, storedMatches: counted[0]?.count ?? 0 };
}

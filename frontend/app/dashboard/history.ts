// Past conversations from SurrealDB, in the same shape as a live arrival response. Server-only.
import { Surreal } from "surrealdb";
import type { Conversation, FruitAttributes, FruitType, Match, PreferenceKey, PreferenceScore, Tier } from "@/lib/types";

const LIMIT = 30;

let connection: Promise<Surreal> | null = null;

function getDb(): Promise<Surreal> {
  connection ??= (async () => {
    const db = new Surreal();
    await db.connect(process.env.SURREAL_URL ?? "http://127.0.0.1:8000", {
      namespace: "matchmaking",
      database: "matchmaking",
      authentication: {
        username: process.env.SURREAL_USER ?? "root",
        password: process.env.SURREAL_PASS ?? "root",
      },
    });
    return db;
  })().catch((error) => {
    connection = null;
    throw error;
  });
  return connection;
}

interface EdgeRow {
  in: string;
  out: string;
  apple_to_orange: number;
  orange_to_apple: number;
  mutual: number;
  breakdown: { apple: PreferenceScore[]; orange: PreferenceScore[] };
  message_to_newcomer?: string;
  message_to_match?: string;
}

interface FruitRow {
  id: string;
  type: FruitType;
  attributes: FruitAttributes;
  preferences: Partial<Record<PreferenceKey, unknown>>;
  said: { attributes: string; preferences: string };
  importance?: Partial<Record<PreferenceKey, Tier>>;
  reply: { intro: string; source: "llm" | "fallback" };
  created_at: string;
  edges: EdgeRow[];
}

function toConversation(row: FruitRow): Conversation {
  const isApple = row.type === "apple";
  const candidateOf = (e: EdgeRow) => String(isApple ? e.out : e.in);

  const topMatches: Match[] = row.edges.map((e) => ({
    candidateId: candidateOf(e),
    newcomerSide: {
      score: isApple ? e.apple_to_orange : e.orange_to_apple,
      details: isApple ? e.breakdown.apple : e.breakdown.orange,
    },
    candidateSide: {
      score: isApple ? e.orange_to_apple : e.apple_to_orange,
      details: isApple ? e.breakdown.orange : e.breakdown.apple,
    },
    mutual: e.mutual,
  }));

  return {
    fruit: {
      id: String(row.id),
      type: row.type,
      attributes: row.attributes,
      preferences: row.preferences,
      said: row.said,
      importance: row.importance ?? {},
    },
    topMatches,
    messages: {
      toNewcomer: {
        intro: row.reply.intro,
        matches: row.edges.map((e) => ({
          candidateId: candidateOf(e),
          mutualPercent: Math.round(e.mutual * 100),
          why: e.message_to_newcomer ?? "",
        })),
      },
      toMatches: row.edges.map((e) => ({
        candidateId: candidateOf(e),
        mutualPercent: Math.round(e.mutual * 100),
        message: e.message_to_match ?? "",
      })),
      source: row.reply.source,
    },
    createdAt: row.created_at,
  };
}

export async function getConversationHistory(): Promise<{ conversations: Conversation[]; error?: string }> {
  try {
    const db = await getDb();
    const [rows] = await db
      .query<[FruitRow[]]>(
        `SELECT id, type, attributes, preferences, said, importance, reply, created_at,
           (SELECT * FROM match
              WHERE initiated_by = $parent.type AND (in = $parent.id OR out = $parent.id)
              ORDER BY rank) AS edges
         FROM fruit WHERE reply != NONE ORDER BY created_at DESC LIMIT $limit;`,
        { limit: LIMIT },
      )
      .json();
    return { conversations: rows.map(toConversation) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { conversations: [], error: `Couldn't load earlier conversations from SurrealDB (${reason}).` };
  }
}

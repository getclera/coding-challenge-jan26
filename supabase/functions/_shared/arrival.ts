// The arrival flow, shared by get-incoming-apple and get-incoming-orange.
import {
  communicateAttributes,
  communicatePreferences,
  generateFruit,
  type Fruit,
  type FruitType,
} from "./generateFruit.ts";
import { saveFruitAndGetCandidates, saveMatches } from "./db.ts";
import { json, preflight } from "./http.ts";
import { type Importance, readImportance } from "./importance.ts";
import { writeMessages } from "./llm.ts";
import type { WrittenMessages } from "./messages.ts";
import { type Match, pickTopMatches, rankCandidates, TOP_N } from "./score.ts";

export interface ArrivalResult {
  fruit: Fruit & { id: string; said: { attributes: string; preferences: string }; importance: Importance };
  candidatesConsidered: number;
  topMatches: Match[];
  messages: WrittenMessages;
}

export async function runArrival(type: FruitType): Promise<ArrivalResult> {
  // 1. Generate
  const fruit = generateFruit(type);

  // 2. Describe
  const said = {
    attributes: communicateAttributes(fruit),
    preferences: communicatePreferences(fruit),
  };

  const importance = readImportance(fruit.preferences, said.preferences);

  // 3. Store, and load the other basket in the same query
  const { id, candidates } = await saveFruitAndGetCandidates(fruit, said, importance);

  // 4. Match
  const topMatches = pickTopMatches(rankCandidates({ ...fruit, importance }, candidates), TOP_N);

  // 5. Write the messages (falls back to a template if the LLM fails)
  const messages = await writeMessages({
    newcomer: { type, attributes: fruit.attributes, said },
    matches: topMatches,
    candidateAttributes: Object.fromEntries(candidates.map((c) => [c.id, c.attributes])),
  });

  await saveMatches({ id, type }, topMatches, messages);

  return {
    fruit: { ...fruit, id, said, importance },
    candidatesConsidered: candidates.length,
    topMatches,
    messages,
  };
}

export async function handleArrival(req: Request, type: FruitType): Promise<Response> {
  if (req.method === "OPTIONS") return preflight();

  try {
    return json(await runArrival(type), 200);
  } catch (error) {
    console.error(`Error processing incoming ${type}:`, error);
    return json(
      {
        error: `Failed to process incoming ${type}`,
        details: error instanceof Error ? error.message : "Unknown error",
      },
      500,
    );
  }
}

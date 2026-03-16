import { task, logger } from "@trigger.dev/sdk/v3";
import type { Fruit, FruitRecord, MatchResult } from "../lib/types.ts";
import { matchFruit, buildFilterQuery } from "../lib/matching.ts";
import { querySurreal } from "./lib/surrealdb.ts";

interface MatchFruitPayload {
  fruitId: string;
  fruit: Fruit;
  topK?: number;
}

interface ParsedRecordId {
  table: string;
  key: string;
}

function parseRecordId(recordId: string): ParsedRecordId {
  const separatorIndex = recordId.indexOf(":");
  if (separatorIndex <= 0 || separatorIndex === recordId.length - 1) {
    throw new Error(`Invalid Surreal record id: ${recordId}`);
  }
  return {
    table: recordId.slice(0, separatorIndex),
    key: recordId.slice(separatorIndex + 1),
  };
}

function buildResponse(
  fruitType: Fruit["type"] | null,
  matches: MatchResult[],
) {
  return {
    fruitType,
    matches: matches.map((m) => ({
      candidateId: m.candidateId,
      appleToOrangeScore: m.appleToOrangeScore,
      orangeToAppleScore: m.orangeToAppleScore,
      mutualScore: m.mutualScore,
    })),
  };
}

export const computeFruitMatchesTask = task({
  id: "match-fruit",
  run: async (payload: MatchFruitPayload | undefined) => {
    if (!payload || !payload.fruit || !payload.fruitId) {
      logger.warn("match-fruit: called without a valid payload, fruit, or fruitId", {
        payload,
      });
      return buildResponse(null, []);
    }

    const { fruit, fruitId, topK = 5 } = payload;
    const oppositeType = fruit.type === "apple" ? "orange" : "apple";

    logger.info("match-fruit: fetching filtered candidates", {
      fruitType: fruit.type,
      oppositeType,
    });

    const query = buildFilterQuery(fruit.preferences, oppositeType);
    const candidateResults = await querySurreal<FruitRecord[]>(query);
    const candidates = candidateResults[0]?.result ?? [];

    logger.info("match-fruit: candidates fetched", {
      count: candidates.length,
    });

    if (candidates.length === 0) {
      return buildResponse(fruit.type, []);
    }

    const scored = matchFruit(fruit, candidates, topK);

    for (const match of scored) {
      const [fromId, toId] = fruit.type === "apple"
        ? [fruitId, match.candidateId]
        : [match.candidateId, fruitId];
      const fromRecord = parseRecordId(fromId);
      const toRecord = parseRecordId(toId);

      await querySurreal(
        `DELETE matched
         WHERE in = type::thing($fromTable, $fromKey)
           AND out = type::thing($toTable, $toKey);
         RELATE type::thing($fromTable, $fromKey)->matched->type::thing($toTable, $toKey) SET
           apple_to_orange_score = $appleToOrangeScore,
           orange_to_apple_score = $orangeToAppleScore,
           mutual_score = $mutualScore;`,
        {
          fromTable: fromRecord.table,
          fromKey: fromRecord.key,
          toTable: toRecord.table,
          toKey: toRecord.key,
          appleToOrangeScore: match.appleToOrangeScore,
          orangeToAppleScore: match.orangeToAppleScore,
          mutualScore: match.mutualScore,
        },
      );
    }

    return buildResponse(fruit.type, scored);
  },
});


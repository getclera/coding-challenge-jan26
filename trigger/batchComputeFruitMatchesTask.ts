import { task, logger } from "@trigger.dev/sdk/v3";
import type { Fruit, FruitRecord } from "../lib/types.ts";
import { computeFruitMatchesTask } from "./computeFruitMatchesTask.ts";
import { querySurreal } from "./lib/surrealdb.ts";

interface BatchMatchingPayload {
  topK?: number;
  chunkSize?: number;
  generateLlm?: boolean;
  llmTopN?: number;
}

export const batchComputeFruitMatchesTask = task({
  id: "batch-matchmaking",
  maxDuration: 300,
  run: async (payload: BatchMatchingPayload) => {
    const {
      topK = 5,
      chunkSize = 100,
    } = payload;

    logger.info("batch-matchmaking: starting", { topK, chunkSize });

    let offset = 0;
    let totalProcessed = 0;

    // Process apples then oranges so both directions can be precomputed
    const types: ("apple" | "orange")[] = ["apple", "orange"];

    for (const type of types) {
      while (true) {
        const pageQuery =
          `SELECT * FROM ${type} ORDER BY created_at LIMIT ${chunkSize} START ${offset};`;
        const pageResults = await querySurreal<FruitRecord[]>(pageQuery);
        const fruits = pageResults[0]?.result ?? [];

        if (fruits.length === 0) break;

        logger.info("batch-matchmaking: processing page", {
          type,
          offset,
          count: fruits.length,
        });

        // Trigger the computeFruitMatchesTask for all fruits in the page.
        // Pages are processed sequentially to control load; within a page
        // we can safely fan out the work.
        await Promise.all(
          (fruits as FruitRecord[]).map((fruit) =>
            computeFruitMatchesTask.trigger({
              fruitId: fruit.id,
              fruit: {
                type: fruit.type,
                attributes: fruit.attributes,
                preferences: fruit.preferences,
              } as Fruit,
              topK,
            })
          ),
        );

        totalProcessed += fruits.length;
        offset += fruits.length;
      }

      // reset offset for next type
      offset = 0;
    }

    logger.info("batch-matchmaking: completed", { totalProcessed });

    return {
      totalProcessed,
    };
  },
});


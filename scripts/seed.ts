/**
 * Seed Script
 *
 * Reads data/raw_apples_and_oranges.json, generates communication text
 * for each fruit, and loads everything into SurrealDB.
 *
 * Usage:
 *   deno run --allow-net --allow-read --allow-env scripts/seed.ts
 *   deno run --allow-net --allow-read --allow-env scripts/seed.ts --match
 */
import "https://deno.land/std@0.208.0/dotenv/load.ts";
import {
  communicateAttributes,
  communicatePreferences,
} from "../supabase/functions/_shared/generateFruit.ts";
import type { Fruit } from "../lib/types.ts";

import { querySurreal } from "../supabase/functions/_shared/surrealdb.ts";

const TRIGGER_API_URL = Deno.env.get("TRIGGER_API_URL") ?? "https://api.trigger.dev";
const TRIGGER_SECRET_KEY = Deno.env.get("TRIGGER_SECRET_KEY") ?? "";

async function triggerBatchMatch() {
  if (!TRIGGER_SECRET_KEY) {
    console.warn(
      "TRIGGER_SECRET_KEY is not set. Skipping batch matchmaking trigger.",
    );
    return;
  }

  console.log("\n🚀 Triggering batch-matchmaking task after seed...");

  const response = await fetch(
    `${TRIGGER_API_URL}/api/v1/tasks/batch-matchmaking/trigger`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${TRIGGER_SECRET_KEY}`,
      },
      body: JSON.stringify({
        payload: {
          topK: 5,
          chunkSize: 100,
          generateLlm: false,
        },
      }),
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Trigger.dev API error (${response.status}): ${errorText}`,
    );
  }

  const run = await response.json();
  console.log("✅ Batch matchmaking started. Run handle:");
  console.log(JSON.stringify(run, null, 2));
}

// ============================================================================
// Main
// ============================================================================

async function main() {
  const shouldMatch = Deno.args.includes("--match");
  console.log("🌱 Starting seed process...\n");


  // Step 1: Clear existing data
  console.log("🗑️  Clearing existing data...");
  await querySurreal("DELETE apple; DELETE orange; DELETE matched;");
  console.log("   Done.\n");

  // Step 2: Read seed data from JSON file
  console.log("📂 Reading seed data from data/raw_apples_and_oranges.json...");
  const jsonPath = new URL("../data/raw_apples_and_oranges.json", import.meta.url);
  const rawJson = await Deno.readTextFile(jsonPath);
  const fruits: Fruit[] = JSON.parse(rawJson);
  console.log(`   Found ${fruits.length} fruits.\n`);

  // Step 3: Insert each fruit with communication text
  let applesInserted = 0;
  let orangesInserted = 0;

  for (const fruit of fruits) {
    // Generate communication text
    const communication = {
      attributes: communicateAttributes(fruit),
      preferences: communicatePreferences(fruit),
    };

    const table = fruit.type === "apple" ? "apple" : "orange";

    // Build the CREATE statement
    const record = {
      type: fruit.type,
      attributes: fruit.attributes,
      preferences: fruit.preferences,
      communication,
    };

    await querySurreal(
      `CREATE ${table} CONTENT $record;`,
      { record },
    );

    if (fruit.type === "apple") {
      applesInserted++;
    } else {
      orangesInserted++;
    }
  }

  console.log(`🍎 Inserted ${applesInserted} apples`);
  console.log(`🍊 Inserted ${orangesInserted} oranges`);

  // Step 4: Verify counts
  console.log("\n🔍 Verifying...");
  const appleCount = await querySurreal("SELECT count() FROM apple GROUP ALL;");
  const orangeCount = await querySurreal("SELECT count() FROM orange GROUP ALL;");

  console.log(`   Apples in DB: ${JSON.stringify(appleCount[0]?.result)}`);
  console.log(`   Oranges in DB: ${JSON.stringify(orangeCount[0]?.result)}`);

  console.log("\n✅ Seed complete!");

  if (shouldMatch) {
    await triggerBatchMatch();
  }
}

// Run
main().catch((err) => {
  console.error("❌ Seed failed:", err);
  Deno.exit(1);
});

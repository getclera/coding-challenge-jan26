/**
 * Seed Script
 *
 * Reads data/raw_apples_and_oranges.json, generates communication text
 * for each fruit, and loads everything into SurrealDB.
 *
 * Usage:
 *   deno run --allow-net --allow-read --allow-env scripts/seed.ts
 */

import {
  communicateAttributes,
  communicatePreferences,
  type Fruit,
} from "../supabase/functions/_shared/generateFruit.ts";

import {
  querySurreal,
  initSchema,
} from "../supabase/functions/_shared/surrealdb.ts";

// ============================================================================
// Main
// ============================================================================

async function main() {
  console.log("🌱 Starting seed process...\n");

  // Step 1: Initialize schema
  console.log("📋 Initializing SurrealDB schema...");
  await initSchema();

  // Step 2: Clear existing data
  console.log("🗑️  Clearing existing data...");
  await querySurreal("DELETE apple; DELETE orange; DELETE matched;");
  console.log("   Done.\n");

  // Step 3: Read seed data from JSON file
  console.log("📂 Reading seed data from data/raw_apples_and_oranges.json...");
  const jsonPath = new URL("../data/raw_apples_and_oranges.json", import.meta.url);
  const rawJson = await Deno.readTextFile(jsonPath);
  const fruits: Fruit[] = JSON.parse(rawJson);
  console.log(`   Found ${fruits.length} fruits.\n`);

  // Step 4: Insert each fruit with communication text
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

  // Step 5: Verify counts
  console.log("\n🔍 Verifying...");
  const appleCount = await querySurreal("SELECT count() FROM apple GROUP ALL;");
  const orangeCount = await querySurreal("SELECT count() FROM orange GROUP ALL;");

  console.log(`   Apples in DB: ${JSON.stringify(appleCount[0]?.result)}`);
  console.log(`   Oranges in DB: ${JSON.stringify(orangeCount[0]?.result)}`);

  console.log("\n✅ Seed complete!");
}

// Run
main().catch((err) => {
  console.error("❌ Seed failed:", err);
  Deno.exit(1);
});

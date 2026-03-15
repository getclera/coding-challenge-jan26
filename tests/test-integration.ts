/**
 * Integration Test for Edge Function Logic
 *
 * Tests the complete flow: generate → store → match → return
 */

import { generateApple, generateOrange } from "../supabase/functions/_shared/generateFruit.ts";
import { getDB, createFruit, getVerifiedFruitsByType, countFruitsByType } from "../supabase/functions/_shared/db.ts";
import { findBestMatches } from "../supabase/functions/_shared/matching.ts";
import type { Fruit } from "../supabase/functions/_shared/matching.ts";

console.log("=".repeat(60));
console.log("Integration Test: Edge Function Logic");
console.log("=".repeat(60) + "\n");

// Connect to database
console.log("📡 Connecting to SurrealDB...");
const db = await getDB();
console.log("✅ Connected\n");

try {
  // Check initial state
  console.log("📊 Initial database state:");
  const initialCounts = await countFruitsByType(db);
  console.log(`  Apples: ${initialCounts.apples}`);
  console.log(`  Oranges: ${initialCounts.oranges}\n`);

  // Test 1: Generate and store an apple
  console.log("🍎 Test 1: Generate and store apple");
  const apple = generateApple();
  console.log(`  Generated apple with ${Object.keys(apple.preferences).length} preferences`);

  const storedApple = await createFruit(db, {
    type: "apple",
    verified: false,
    attributes: apple.attributes,
    preferences: apple.preferences,
    communication: null,
  });
  console.log(`  ✅ Stored apple: ${storedApple.id}\n`);

  // Test 2: Find matches for the apple
  console.log("🔍 Test 2: Find matches for apple");
  const oranges = await getVerifiedFruitsByType(db, "orange");
  console.log(`  Found ${oranges.length} verified oranges`);

  const orangeCandidates: Fruit[] = oranges.map((o) => ({
    type: "orange" as const,
    attributes: o.attributes,
    preferences: o.preferences,
  }));

  const appleForMatching: Fruit = {
    type: "apple",
    attributes: apple.attributes,
    preferences: apple.preferences,
  };

  const appleMatches = findBestMatches(appleForMatching, orangeCandidates, 5);
  console.log(`  ✅ Found ${appleMatches.length} matches`);

  if (appleMatches.length > 0) {
    console.log("\n  Top 3 matches:");
    appleMatches.slice(0, 3).forEach((m, i) => {
      console.log(`    ${i + 1}. Score: ${m.score.mutualScore.toFixed(1)}% (confidence: ${m.score.matchConfidence.toFixed(1)}%)`);
    });
  }

  // Test 3: Generate and store an orange
  console.log("\n🍊 Test 3: Generate and store orange");
  const orange = generateOrange();
  console.log(`  Generated orange with ${Object.keys(orange.preferences).length} preferences`);

  const storedOrange = await createFruit(db, {
    type: "orange",
    verified: false,
    attributes: orange.attributes,
    preferences: orange.preferences,
    communication: null,
  });
  console.log(`  ✅ Stored orange: ${storedOrange.id}\n`);

  // Test 4: Find matches for the orange
  console.log("🔍 Test 4: Find matches for orange");
  const apples = await getVerifiedFruitsByType(db, "apple");
  console.log(`  Found ${apples.length} verified apples`);

  const appleCandidates: Fruit[] = apples.map((a) => ({
    type: "apple" as const,
    attributes: a.attributes,
    preferences: a.preferences,
  }));

  const orangeForMatching: Fruit = {
    type: "orange",
    attributes: orange.attributes,
    preferences: orange.preferences,
  };

  const orangeMatches = findBestMatches(orangeForMatching, appleCandidates, 5);
  console.log(`  ✅ Found ${orangeMatches.length} matches`);

  if (orangeMatches.length > 0) {
    console.log("\n  Top 3 matches:");
    orangeMatches.slice(0, 3).forEach((m, i) => {
      console.log(`    ${i + 1}. Score: ${m.score.mutualScore.toFixed(1)}% (confidence: ${m.score.matchConfidence.toFixed(1)}%)`);
    });
  }

  // Check final state
  console.log("\n📊 Final database state:");
  const finalCounts = await countFruitsByType(db);
  console.log(`  Apples: ${finalCounts.apples} (+${finalCounts.apples - initialCounts.apples})`);
  console.log(`  Oranges: ${finalCounts.oranges} (+${finalCounts.oranges - initialCounts.oranges})`);

  console.log("\n" + "=".repeat(60));
  console.log("✅ All integration tests passed!");
  console.log("=".repeat(60));
} catch (error) {
  console.error("\n❌ Test failed:", error);
  throw error;
} finally {
  await db.close();
}

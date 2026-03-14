/**
 * Test LLM Integration
 *
 * Tests the complete flow with match announcement generation
 */

import { generateApple, generateOrange, communicateAttributes, communicatePreferences } from "../supabase/functions/_shared/generateFruit.ts";
import { getDB, createFruit, getVerifiedFruitsByType, countMatches, getAllMatches } from "../supabase/functions/_shared/db.ts";
import { findBestMatches } from "../supabase/functions/_shared/matching.ts";
import { generateMatchAnnouncement } from "../supabase/functions/_shared/llm.ts";
import type { Fruit } from "../supabase/functions/_shared/matching.ts";

console.log("=".repeat(60));
console.log("LLM Integration Test");
console.log("=".repeat(60) + "\n");

// Connect to database
console.log("📡 Connecting to SurrealDB...");
const db = await getDB();
console.log("✅ Connected\n");

try {
  // Test: Generate apple and find orange match with announcement
  console.log("🍎 Test: Generate Apple + Match Announcement\n");

  const apple = generateApple();
  const appleAttrs = communicateAttributes(apple);
  const applePrefs = communicatePreferences(apple);

  console.log("Apple says:");
  console.log(`  "${appleAttrs}"`);
  console.log(`  "${applePrefs}"\n`);

  const storedApple = await createFruit(db, {
    type: "apple",
    verified: false,
    attributes: apple.attributes,
    preferences: apple.preferences,
    communication: {
      attributes: appleAttrs,
      preferences: applePrefs,
    },
  });
  console.log(`✅ Stored apple: ${storedApple.id}\n`);

  // Find matches
  console.log("🔍 Finding orange matches...");
  const oranges = await getVerifiedFruitsByType(db, "orange");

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

  const matches = findBestMatches(appleForMatching, orangeCandidates, 3);
  console.log(`✅ Found ${matches.length} matches\n`);

  if (matches.length > 0) {
    const topMatch = matches[0];
    const topOrange = oranges.find(
      (o) =>
        JSON.stringify(o.attributes) === JSON.stringify(topMatch.fruit.attributes) &&
        JSON.stringify(o.preferences) === JSON.stringify(topMatch.fruit.preferences)
    );

    if (topOrange) {
      console.log("🎯 Top Match Details:");
      console.log(`  Orange ID: ${topOrange.id}`);
      console.log(`  Mutual Score: ${topMatch.score.mutualScore}%`);
      console.log(`  Apple → Orange: ${topMatch.score.appleToOrangeScore}%`);
      console.log(`  Orange → Apple: ${topMatch.score.orangeToAppleScore}%`);
      console.log(`  Confidence: ${topMatch.score.matchConfidence}%\n`);

      console.log("🤖 Generating LLM Announcement...\n");

      const announcement = await generateMatchAnnouncement({
        apple: storedApple,
        orange: topOrange,
        score: topMatch.score,
      });

      console.log("📢 MATCH ANNOUNCEMENT:");
      console.log("─".repeat(60));
      console.log(announcement);
      console.log("─".repeat(60) + "\n");
    }
  }

  // Check match count
  const matchCount = await countMatches(db);
  console.log(`📊 Total matches in database: ${matchCount}\n`);

  if (matchCount > 0) {
    console.log("🔍 Sample of stored matches:");
    const allMatches = await getAllMatches(db);
    allMatches.slice(0, 2).forEach((match, i) => {
      console.log(`\n  Match ${i + 1}:`);
      console.log(`    Apple: ${match.appleId}`);
      console.log(`    Orange: ${match.orangeId}`);
      console.log(`    Score: ${match.mutualScore}%`);
      if (match.announcement) {
        console.log(`    Announcement: "${match.announcement.substring(0, 100)}..."`);
      }
    });
  }

  console.log("\n" + "=".repeat(60));
  console.log("✅ LLM integration test passed!");
  console.log("=".repeat(60));
} catch (error) {
  console.error("\n❌ Test failed:", error);
  throw error;
} finally {
  await db.close();
}

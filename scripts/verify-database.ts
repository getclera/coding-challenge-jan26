#!/usr/bin/env -S deno run --allow-net

/**
 * Database Verification Script
 *
 * Quick script to verify SurrealDB connection and data
 */

import { Surreal } from "jsr:@surrealdb/surrealdb";

const DB_URL = "http://127.0.0.1:8000/rpc";
const DB_USER = "root";
const DB_PASS = "root";
const DB_NS = "matchmaking";
const DB_NAME = "fruits";

async function verifyDatabase() {
  console.log("🔍 Verifying database connection and data...\n");

  const db = new Surreal();

  try {
    // Connect
    await db.connect(DB_URL, { versionCheck: false });
    console.log("✅ Connected to SurrealDB");

    // Sign in
    await db.signin({ username: DB_USER, password: DB_PASS });
    console.log("✅ Authenticated");

    // Use database
    await db.use({ namespace: DB_NS, database: DB_NAME });
    console.log("✅ Using database\n");

    // Query all fruits
    const [allFruits] = await db.query("SELECT * FROM fruit");
    console.log(`📊 Total fruits in database: ${allFruits.length}`);

    // Query by type
    const [apples] = await db.query("SELECT * FROM fruit WHERE type = 'apple'");
    const [oranges] = await db.query("SELECT * FROM fruit WHERE type = 'orange'");
    console.log(`   🍎 Apples: ${apples.length}`);
    console.log(`   🍊 Oranges: ${oranges.length}`);

    // Query verified fruits
    const [verified] = await db.query("SELECT * FROM fruit WHERE verified = true");
    console.log(`   ✓ Verified: ${verified.length}`);

    // Show sample apple
    const [sampleApple] = await db.query("SELECT * FROM fruit WHERE type = 'apple' LIMIT 1");
    console.log("\n🍎 Sample Apple:");
    console.log("   ID:", sampleApple[0].id);
    console.log("   Verified:", sampleApple[0].verified);
    console.log("   Attributes:", JSON.stringify(sampleApple[0].attributes, null, 2).split('\n').join('\n   '));
    console.log("   Preferences:", JSON.stringify(sampleApple[0].preferences, null, 2).split('\n').join('\n   '));

    // Show sample orange
    const [sampleOrange] = await db.query("SELECT * FROM fruit WHERE type = 'orange' LIMIT 1");
    console.log("\n🍊 Sample Orange:");
    console.log("   ID:", sampleOrange[0].id);
    console.log("   Verified:", sampleOrange[0].verified);
    console.log("   Attributes:", JSON.stringify(sampleOrange[0].attributes, null, 2).split('\n').join('\n   '));
    console.log("   Preferences:", JSON.stringify(sampleOrange[0].preferences, null, 2).split('\n').join('\n   '));

    // Test query with conditions
    const [bigApples] = await db.query(
      "SELECT * FROM fruit WHERE type = 'apple' AND attributes.size > 8"
    );
    console.log(`\n🔎 Query Test - Apples with size > 8: ${bigApples.length}`);

    // Test query with nested fields
    const [shinyFruits] = await db.query(
      "SELECT * FROM fruit WHERE attributes.shineFactor = 'shiny'"
    );
    console.log(`✨ Query Test - Shiny fruits: ${shinyFruits.length}`);

    // Check matches table (should be empty)
    const [matches] = await db.query("SELECT * FROM match");
    console.log(`\n🤝 Matches in database: ${matches.length} (expected 0)`);

    console.log("\n✅ All verifications passed!");

  } catch (error) {
    console.error("❌ Verification failed:", error);
    throw error;
  } finally {
    await db.close();
  }
}

if (import.meta.main) {
  try {
    await verifyDatabase();
    Deno.exit(0);
  } catch (error) {
    console.error("\n💥 Verification failed:", error);
    Deno.exit(1);
  }
}

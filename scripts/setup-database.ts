#!/usr/bin/env -S deno run --allow-net --allow-read

/**
 * Database Setup Script
 *
 * This script:
 * 1. Connects to SurrealDB
 * 2. Creates the namespace and database
 * 3. Defines the schema (tables and indexes)
 * 4. Loads seed data from raw_apples_and_oranges.json with verified: true
 */

import { Surreal } from "jsr:@surrealdb/surrealdb";
import { generateSeededFruitName } from "../supabase/functions/_shared/fruitNames.ts";

const DB_URL = Deno.env.get("SURREALDB_URL") || "http://127.0.0.1:8000/rpc";
const DB_USER = "root";
const DB_PASS = "root";
const DB_NS = "matchmaking";
const DB_NAME = "fruits";

// ============================================================================
// Types
// ============================================================================

type ShineFactor = "dull" | "neutral" | "shiny" | "extraShiny";

interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: ShineFactor | null;
  hasChemicals: boolean | null;
}

interface NumberRange {
  min?: number;
  max?: number;
}

interface FruitPreferences {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: ShineFactor | ShineFactor[];
  hasChemicals?: boolean;
}

interface SeedFruit {
  type: "apple" | "orange";
  attributes: FruitAttributes;
  preferences: {
    must_haves: FruitPreferences;
    nice_to_haves: FruitPreferences;
  };
}

// ============================================================================
// Main Setup Function
// ============================================================================

async function setupDatabase() {
  console.log("🚀 Starting database setup...\n");

  // Connect to SurrealDB
  const db = new Surreal();

  try {
    await db.connect(DB_URL, {
      versionCheck: false, // Bypass version check for SurrealDB 3.x
    });
    console.log("✅ Connected to SurrealDB");

    // Sign in
    await db.signin({
      username: DB_USER,
      password: DB_PASS,
    });
    console.log("✅ Signed in as root");

    // Use namespace and database (will be auto-created)
    await db.use({ namespace: DB_NS, database: DB_NAME });
    console.log(`✅ Using namespace: ${DB_NS}, database: ${DB_NAME}\n`);

    // Define schema
    await defineSchema(db);

    // Load seed data
    await loadSeedData(db);

    // Show summary
    await showSummary(db);

    console.log("\n🎉 Database setup complete!");
  } catch (error) {
    console.error("❌ Error during setup:", error);
    throw error;
  } finally {
    await db.close();
  }
}

// ============================================================================
// Schema Definition
// ============================================================================

async function defineSchema(db: Surreal) {
  console.log("📐 Defining schema...");

  // Create namespace and database if they don't exist
  await db.query(`DEFINE NAMESPACE IF NOT EXISTS matchmaking`);
  await db.query(`DEFINE DATABASE IF NOT EXISTS fruits`);

  // Remove existing tables to start fresh
  try {
    await db.query(`REMOVE TABLE IF EXISTS fruit`);
    await db.query(`REMOVE TABLE IF EXISTS match`);
  } catch (e) {
    // Ignore errors if tables don't exist
    console.log("  (Skipping table removal - fresh database)");
  }

  // Define fruit table (SCHEMALESS for simplicity - we'll enforce structure in code)
  await db.query(`
    DEFINE TABLE fruit SCHEMALESS;

    -- Indexes for efficient queries
    DEFINE INDEX fruit_type_idx ON fruit FIELDS type;
    DEFINE INDEX fruit_verified_idx ON fruit FIELDS verified;
    DEFINE INDEX fruit_created_idx ON fruit FIELDS createdAt;
  `);

  console.log("  ✅ Defined fruit table");

  // Define match table
  await db.query(`
    DEFINE TABLE match SCHEMALESS;

    -- Indexes
    DEFINE INDEX match_apple_idx ON match FIELDS appleId;
    DEFINE INDEX match_orange_idx ON match FIELDS orangeId;
    DEFINE INDEX match_created_idx ON match FIELDS createdAt;
  `);

  console.log("  ✅ Defined match table\n");
}

// ============================================================================
// Load Seed Data
// ============================================================================

async function loadSeedData(db: Surreal) {
  console.log("📦 Loading seed data...");

  // Read the seed data file
  const seedDataPath = new URL("../data/dataset-modified.json", import.meta.url);
  const seedDataText = await Deno.readTextFile(seedDataPath);
  const seedFruits: SeedFruit[] = JSON.parse(seedDataText);

  console.log(`  Found ${seedFruits.length} fruits in seed data`);

  // Insert each fruit with verified: true
  let applesLoaded = 0;
  let orangesLoaded = 0;

  for (let i = 0; i < seedFruits.length; i++) {
    const fruit = seedFruits[i];

    // Convert snake_case to camelCase for preferences
    const structuredPreferences = {
      mustHaves: fruit.preferences.must_haves || {},
      niceToHaves: fruit.preferences.nice_to_haves || {}
    };

    await db.create("fruit", {
      type: fruit.type,
      name: generateSeededFruitName(fruit.type, i),  // Seeded random name
      verified: true,  // Mark seed data as verified
      attributes: fruit.attributes,
      preferences: structuredPreferences,  // Use structured format with mustHaves/niceToHaves
      communication: null,  // Seed data doesn't have natural language descriptions
      createdAt: new Date(),
    });

    if (fruit.type === "apple") {
      applesLoaded++;
    } else {
      orangesLoaded++;
    }
  }

  console.log(`  ✅ Loaded ${applesLoaded} verified apples`);
  console.log(`  ✅ Loaded ${orangesLoaded} verified oranges\n`);
}

// ============================================================================
// Show Summary
// ============================================================================

async function showSummary(db: Surreal) {
  console.log("📊 Database Summary:");

  // Count total fruits
  const [totalResult] = await db.query("SELECT count() FROM fruit GROUP ALL");
  const total = totalResult?.[0]?.count ?? 0;
  console.log(`  Total fruits: ${total}`);

  // Count by type
  const [typeResult] = await db.query("SELECT type, count() FROM fruit GROUP BY type");
  if (typeResult) {
    for (const row of typeResult) {
      console.log(`    ${row.type}s: ${row.count}`);
    }
  }

  // Count verified
  const [verifiedResult] = await db.query("SELECT count() FROM fruit WHERE verified = true GROUP ALL");
  const verified = verifiedResult?.[0]?.count ?? 0;
  console.log(`  Verified fruits: ${verified}`);

  // Sample fruit
  const [sampleResult] = await db.query("SELECT * FROM fruit LIMIT 1");
  if (sampleResult?.[0]) {
    console.log("\n  Sample fruit:");
    console.log("  " + JSON.stringify(sampleResult[0], null, 2).split('\n').join('\n  '));
  }
}

// ============================================================================
// Run
// ============================================================================

if (import.meta.main) {
  try {
    await setupDatabase();
    Deno.exit(0);
  } catch (error) {
    console.error("\n💥 Setup failed:", error);
    Deno.exit(1);
  }
}

/**
 * Seed Script for SurrealDB
 * 
 * Loads the initial fruit data into SurrealDB.
 * 
 * Run with: deno run --allow-net --allow-read --allow-env scripts/seed.ts
 */

import { createSurrealQuery } from "../supabase/functions/_shared/surrealdb.types.ts";
import type { Fruit } from "../supabase/functions/_shared/generateFruit.ts";

// Configuration from env vars (with local-dev defaults)
const SURREAL_URL = Deno.env.get("SURREAL_URL") ?? "http://localhost:8000";
const SURREAL_NS = Deno.env.get("SURREAL_NS") ?? "test";
const SURREAL_DB = Deno.env.get("SURREAL_DB") ?? "test";
const SURREAL_USER = Deno.env.get("SURREAL_USER") ?? "root";
const SURREAL_PASS = Deno.env.get("SURREAL_PASS") ?? "root";

// Regular queries go through the shared factory
const query = createSurrealQuery({
  url: SURREAL_URL,
  ns: SURREAL_NS,
  db: SURREAL_DB,
  user: SURREAL_USER,
  pass: SURREAL_PASS,
});

/**
 * Initialize the namespace and database.
 * This needs a raw fetch because we can't set NS/DB headers
 * before the namespace and database exist.
 */
async function initDatabase(): Promise<void> {
  const response = await fetch(`${SURREAL_URL}/sql`, {
    method: "POST",
    headers: {
      "Accept": "application/json",
      "Authorization": "Basic " + btoa(`${SURREAL_USER}:${SURREAL_PASS}`),
    },
    body: `
      DEFINE NAMESPACE IF NOT EXISTS ${SURREAL_NS};
      USE NS ${SURREAL_NS};
      DEFINE DATABASE IF NOT EXISTS ${SURREAL_DB};
    `,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to initialize database: ${response.status} - ${text}`);
  }
}

/**
 * Main seed function
 */
async function seed() {
  console.log("🌱 Starting seed process...\n");

  // 0. Initialize namespace and database
  console.log("🔧 Initializing database...");
  await initDatabase();
  console.log("   Done\n");

  // 1. Read the JSON data
  console.log("📖 Reading fruit data...");
  const dataPath = new URL("../data/raw_apples_and_oranges.json", import.meta.url);
  const jsonData = await Deno.readTextFile(dataPath);
  const fruits: Fruit[] = JSON.parse(jsonData);
  
  const apples = fruits.filter(f => f.type === "apple");
  const oranges = fruits.filter(f => f.type === "orange");
  
  console.log(`   Found ${apples.length} apples and ${oranges.length} oranges\n`);

  // 2. Clear existing data (optional, for re-running)
  console.log("🗑️  Clearing existing data...");
  await query("DELETE apple;");
  await query("DELETE orange;");
  console.log("   Done\n");

  // 3. Insert apples
  console.log("🍎 Inserting apples...");
  for (let i = 0; i < apples.length; i++) {
    const apple = apples[i];
    const sql = `CREATE apple SET 
      attributes = ${JSON.stringify(apple.attributes)},
      preferences = ${JSON.stringify(apple.preferences)},
      created_at = time::now();`;
    await query(sql);
  }
  console.log(`   Inserted ${apples.length} apples\n`);

  // 4. Insert oranges
  console.log("🍊 Inserting oranges...");
  for (let i = 0; i < oranges.length; i++) {
    const orange = oranges[i];
    const sql = `CREATE orange SET 
      attributes = ${JSON.stringify(orange.attributes)},
      preferences = ${JSON.stringify(orange.preferences)},
      created_at = time::now();`;
    await query(sql);
  }
  console.log(`   Inserted ${oranges.length} oranges\n`);

  // 5. Verify the data
  console.log("✅ Verifying data...");
  const appleCount = await query("SELECT count() FROM apple GROUP ALL;");
  const orangeCount = await query("SELECT count() FROM orange GROUP ALL;");
  console.log("   Apple count:", JSON.stringify(appleCount));
  console.log("   Orange count:", JSON.stringify(orangeCount));

  console.log("\n🎉 Seed complete!");
}

// Run the seed
seed().catch((error) => {
  console.error("❌ Seed failed:", error);
  Deno.exit(1);
});

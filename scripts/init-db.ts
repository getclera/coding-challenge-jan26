/**
 * Database Initialization Script
 *
 * Reads the declarative db/schema.surql file and applies it to the SurrealDB instance.
 *
 * Usage:
 *   deno run --allow-net --allow-read --allow-env scripts/init-db.ts
 */

import "https://deno.land/std@0.208.0/dotenv/load.ts";
import { querySurreal } from "../supabase/functions/_shared/surrealdb.ts";

async function main() {
  console.log("📋 Initializing SurrealDB schema...");

  const schemaPath = new URL("../db/schema.surql", import.meta.url);
  const schemaSql = await Deno.readTextFile(schemaPath);

  // Apply schema definition to the database
  try {
    await querySurreal(schemaSql);
    console.log("✅ Custom Schema applied successfully!");
  } catch (error) {
    console.error("❌ Failed to apply schema:", error);
    Deno.exit(1);
  }
}

// Run
main().catch((err) => {
  console.error("❌ Database initialization failed:", err);
  Deno.exit(1);
});

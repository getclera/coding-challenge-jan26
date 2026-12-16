// pnpm db:seed: applies the schema and reloads the 40 seed fruits (wipes existing data).
import { readFileSync } from "node:fs";
import { Surreal } from "surrealdb";
import type { Fruit } from "../supabase/functions/_shared/generateFruit.ts";
import { readImportance } from "../supabase/functions/_shared/importance.ts";

const NAMESPACE = "matchmaking";
const DATABASE = "matchmaking";

const db = new Surreal();
await db.connect(process.env.SURREAL_URL ?? "http://127.0.0.1:8000", {
  authentication: {
    username: process.env.SURREAL_USER ?? "root",
    password: process.env.SURREAL_PASS ?? "root",
  },
});

// SurrealDB doesn't create the namespace/database on its own.
await db.query(
  `DEFINE NAMESPACE IF NOT EXISTS ${NAMESPACE}; USE NS ${NAMESPACE}; DEFINE DATABASE IF NOT EXISTS ${DATABASE};`,
);
await db.use({ namespace: NAMESPACE, database: DATABASE });

await db.query(readFileSync("surrealdb/schema.surql", "utf8"));
await db.query("DELETE match; DELETE fruit;");

const fruits: Fruit[] = JSON.parse(readFileSync("data/raw_apples_and_oranges.json", "utf8"));

// Seed fruits have no text of their own; it's generated once (pnpm db:seed-text) so tiers stay the same.
const said: { attributes: string; preferences: string }[] = JSON.parse(
  readFileSync("data/seed_said.json", "utf8"),
);
if (said.length !== fruits.length) {
  throw new Error("data/seed_said.json doesn't match the seed data. Run: pnpm db:seed-text");
}
// Stable ids (apple_01 ... orange_20) so re-seeding doesn't change tie-breaks.
const numbered = { apple: 0, orange: 0 };
const withWords = fruits.map((fruit, i) => ({
  id: `${fruit.type}_${String(++numbered[fruit.type]).padStart(2, "0")}`,
  ...fruit,
  seed: true,
  said: said[i],
  importance: readImportance(fruit.preferences, said[i].preferences),
}));
await db.query("INSERT INTO fruit $fruits", { fruits: withWords });

const [counts] = await db.query("SELECT type, count() AS total FROM fruit GROUP BY type");
console.table(counts);
await db.close();

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  communicateAttributes,
  communicatePreferences,
  type Fruit,
} from "../supabase/functions/_shared/generateFruit";
import { surrealQuery, initDatabase } from "../supabase/functions/_shared/db";

async function seed() {
  console.log("Initializing database...");
  await initDatabase();

  console.log("Clearing existing data...");
  await surrealQuery("DELETE apple; DELETE orange;");

  console.log("Reading seed data...");
  const dataPath = join(process.cwd(), "data", "raw_apples_and_oranges.json");
  const rawData: Fruit[] = JSON.parse(readFileSync(dataPath, "utf-8"));

  const apples = rawData.filter((f) => f.type === "apple");
  const oranges = rawData.filter((f) => f.type === "orange");

  console.log(`Found ${apples.length} apples and ${oranges.length} oranges`);

  const statements: string[] = [];

  for (let i = 0; i < apples.length; i++) {
    const fruit = apples[i];
    const attrText = communicateAttributes(fruit);
    const prefText = communicatePreferences(fruit);

    const record = {
      attributes: fruit.attributes,
      preferences: fruit.preferences,
      communication: {
        attributes: attrText,
        preferences: prefText,
      },
      messages: [
        {
          role: "user",
          content: `${attrText}\n\n${prefText}`,
          timestamp: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    statements.push(`CREATE apple:${i + 1} CONTENT ${JSON.stringify(record)}`);
  }

  for (let i = 0; i < oranges.length; i++) {
    const fruit = oranges[i];
    const attrText = communicateAttributes(fruit);
    const prefText = communicatePreferences(fruit);

    const record = {
      attributes: fruit.attributes,
      preferences: fruit.preferences,
      communication: {
        attributes: attrText,
        preferences: prefText,
      },
      messages: [
        {
          role: "user",
          content: `${attrText}\n\n${prefText}`,
          timestamp: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    statements.push(
      `CREATE orange:${i + 1} CONTENT ${JSON.stringify(record)}`
    );
  }

  console.log("Inserting fruits into SurrealDB...");
  const results = await surrealQuery(statements.join(";\n") + ";");

  const errors = (results as Array<{ status: string; result?: unknown }>).filter(
    (r) => r.status !== "OK"
  );
  if (errors.length > 0) {
    console.error("Some inserts failed:", JSON.stringify(errors, null, 2));
    process.exit(1);
  }

  console.log(
    `Seeded ${apples.length} apples and ${oranges.length} oranges successfully.`
  );

  const verification = (await surrealQuery(
    "SELECT count() FROM apple GROUP ALL; SELECT count() FROM orange GROUP ALL;"
  )) as Array<{ status: string; result: Array<{ count: number }> }>;
  console.log("Verification:", JSON.stringify(verification, null, 2));
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});

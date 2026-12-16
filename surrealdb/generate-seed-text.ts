// pnpm db:seed-text: writes data/seed_said.json, the generated text for the 40 seed fruits.
import { readFileSync, writeFileSync } from "node:fs";
import {
  communicateAttributes,
  communicatePreferences,
  type Fruit,
} from "../supabase/functions/_shared/generateFruit.ts";

const fruits: Fruit[] = JSON.parse(readFileSync("data/raw_apples_and_oranges.json", "utf8"));

// Same order as the raw file; seed.ts matches by position.
const said = fruits.map((fruit) => ({
  attributes: communicateAttributes(fruit),
  preferences: communicatePreferences(fruit),
}));

writeFileSync("data/seed_said.json", JSON.stringify(said, null, 2) + "\n");
console.log(`Wrote words for ${said.length} seed fruits to data/seed_said.json`);

// Every phrase the generator can produce maps to a tier. Run with: pnpm test
import { mock, test } from "node:test";
import { deepEqual, equal, ok } from "node:assert/strict";
import { communicatePreferences, type FruitPreferences, generateFruit } from "./generateFruit.ts";
import { OPENER_TIERS, PHRASES, readImportance, tierFromText } from "./importance.ts";

type Key = keyof FruitPreferences;

test("the table holds all 61 preference phrases and 10 openers", () => {
  equal(Object.values(PHRASES).flat().length, 61);
  equal(Object.keys(OPENER_TIERS).length, 10);
});

test("every phrase the generator says gets a tier (1,000 random fruits)", () => {
  for (let i = 0; i < 1000; i++) {
    const fruit = generateFruit(i % 2 ? "apple" : "orange");
    const said = communicatePreferences(fruit);
    for (const key of Object.keys(fruit.preferences) as Key[]) {
      ok(tierFromText(key, said), `no tier for ${key} in: ${said}`);
    }
  }
});

test("tiers follow the groupings", () => {
  equal(tierFromText("hasWorm", "And please, no worms. That's a dealbreaker."), "must");
  equal(tierFromText("hasWorm", "I'd really rather not deal with any worm situations."), "strong");
  equal(tierFromText("hasWorm", "Surprisingly, I don't mind a worm. It adds character."), "dontMind");
  equal(tierFromText("hasChemicals", "organic is important to me."), "strong");
  equal(tierFromText("hasChemicals", "chemical treatment doesn't bother me."), "dontMind");
  equal(tierFromText("hasLeaf", "no leaf needed."), "dontMind");
  equal(tierFromText("shineFactor", "shiny or extra shiny – any of those work for me."), "soft");
  equal(tierFromText("weight", "I prefer lighter apples – 200g max."), "normal");
});

test("neutral phrases take their opener's tier", () => {
  equal(tierFromText("size", "I'd really like an orange that's between 6 and 10 in size."), "strong");
  equal(tierFromText("size", "I'm hoping for an orange that's between 6 and 10 in size."), "normal");
  equal(tierFromText("hasStem", "It would be nice if an apple without a stem."), "soft");
});

test("unrecognised wording falls back to normal and is logged; no preferences = no tiers", () => {
  const warn = mock.method(console, "warn", () => {});
  deepEqual(readImportance({ hasLeaf: true }, "something the table has never seen"), { hasLeaf: "normal" });
  equal(warn.mock.callCount(), 1);
  ok(String(warn.mock.calls[0].arguments[0]).includes('"hasLeaf"'));
  deepEqual(readImportance({}, "I'm easy-going when it comes to preferences. Surprise me!"), {});
  equal(warn.mock.callCount(), 1); // nothing to read, nothing to log
  warn.mock.restore();
});

// A basket small enough to check every number by hand. Run with: pnpm test
import { test } from "node:test";
import { deepEqual, equal } from "node:assert/strict";
import type { FruitAttributes } from "./generateFruit.ts";
import { buildMetrics, type MetricsFruit } from "./metrics.ts";

const attrs = (overrides: Partial<FruitAttributes> = {}): FruitAttributes => ({
  size: 7,
  weight: 180,
  hasStem: true,
  hasLeaf: false,
  hasWorm: false,
  shineFactor: "shiny",
  hasChemicals: false,
  ...overrides,
});

// Two apples that want a leaf; one orange has a leaf, one doesn't. The oranges want nothing.
const basket: MetricsFruit[] = [
  { id: "fruit:a1", type: "apple", seed: true, attributes: attrs(), preferences: { hasLeaf: true } },
  { id: "fruit:a2", type: "apple", seed: true, attributes: attrs(), preferences: { hasLeaf: true } },
  { id: "fruit:o1", type: "orange", seed: true, attributes: attrs({ hasLeaf: true }), preferences: {} },
  { id: "fruit:o2", type: "orange", seed: true, attributes: attrs({ hasLeaf: false }), preferences: {} },
];

test("replay: every seed fruit is matched against the other basket, ours next to random", () => {
  const { replay, totals } = buildMetrics(basket, 0);
  equal(totals.seedFruits, 4);
  equal(replay.fruits, 4);
  // o2 gets no match: the apples want a leaf it doesn't have, so every pair with it is 0%.
  equal(replay.matched, 3);

  // Ours vs random, on the 3 matched fruits. Apples: best is o1 (100%), random is
  // (100% + 0%) / 2. o1: every apple is 100%.
  equal(replay.score.ours, 1);
  equal(replay.score.random, 2 / 3);

  // One wish per pair (the apple's leaf). Ours: met in all 3 top matches. Random: 0.5 + 0.5 + 1.
  deepEqual(replay.wishes.ours, { met: 3, total: 3 });
  deepEqual(replay.wishes.random, { met: 2, total: 3 });

  equal(replay.balance.ours.bothHappy, 1);
  equal(replay.balance.random.bothHappy, 2 / 3);
  equal(replay.balance.random.oneSided, 1 / 3);
});

test("replay: popularity counts top-3 slots, 0% pairs are never picked", () => {
  const { popularity } = buildMetrics(basket, 0).replay;
  // Each apple picks only o1 (o2 is a 0% pair). o1 picks both apples. o2 picks nobody.
  const count = (id: string) => popularity.picks.find((p) => p.id === id)!.count;
  equal(count("fruit:o1"), 2);
  equal(count("fruit:a1"), 1);
  equal(count("fruit:a2"), 1);
  equal(count("fruit:o2"), 0);
  equal(popularity.neverPicked, 1);
  equal(popularity.slots, 4);
  equal(popularity.picks[0].id, "fruit:o1"); // most picked first
});

test("supply: half the oranges can grant the apples' leaf wish", () => {
  const { supply } = buildMetrics(basket, 0).replay;
  const leaf = supply.find((s) => s.feature === "hasLeaf" && s.wisher === "apple")!;
  equal(leaf.wanted, 1);
  equal(leaf.grantable, 0.5);
  const orangeLeaf = supply.find((s) => s.feature === "hasLeaf" && s.wisher === "orange")!;
  equal(orangeLeaf.wanted, 0);
  equal(orangeLeaf.grantable, null); // nobody asked
});

test("llm: arrivals are split by how the message was written; seeds aren't arrivals", () => {
  const arrived = (id: string, reply: MetricsFruit["reply"]): MetricsFruit => ({
    id, type: "apple", attributes: attrs(), preferences: {}, reply,
  });
  const { llm, totals, replay } = buildMetrics([
    ...basket,
    arrived("fruit:x1", { source: "llm", attempts: 1 }),
    arrived("fruit:x2", { source: "llm", attempts: 2 }),
    arrived("fruit:x3", { source: "fallback", attempts: 2, fallback_reason: "llm_failed" }),
    arrived("fruit:x4", { source: "fallback", attempts: 0, fallback_reason: "no_matches" }),
    arrived("fruit:x5", { source: "llm" }), // from before attempts were saved
  ], 12);
  deepEqual(llm, { arrivals: 5, firstTry: 1, retried: 1, llmFailed: 1, noMatches: 1, noApiKey: 0, untracked: 1 });
  equal(totals.arrivals, 5);
  equal(totals.storedMatches, 12);
  equal(replay.fruits, 4); // the replay ignores arrivals: same numbers every time
});

test("a fruit still arriving (saved, no reply yet) is neither a seed nor an arrival", () => {
  // Saved before its LLM message is written, or left behind by a failed arrival.
  const pending: MetricsFruit = { id: "fruit:p1", type: "orange", attributes: attrs({ hasLeaf: true }), preferences: {} };
  const { totals, replay, llm } = buildMetrics([...basket, pending], 0);
  equal(totals.seedFruits, 4);
  equal(replay.fruits, 4);
  equal(replay.popularity.picks.some((p) => p.id === "fruit:p1"), false);
  equal(totals.arrivals, 0);
  equal(llm.arrivals, 0);
  equal(totals.oranges, 3); // still a fruit in the database
});

test("replay: ties go to the less-picked fruit, so equal oranges share the slots", () => {
  // Two identical apples, four identical oranges, nobody wants anything: every pair ties at 100%.
  const same = (id: string, type: "apple" | "orange"): MetricsFruit => ({ id, type, seed: true, attributes: attrs(), preferences: {} });
  const ties = [same("fruit:a1", "apple"), same("fruit:a2", "apple"), ...["o1", "o2", "o3", "o4"].map((o) => same(`fruit:${o}`, "orange"))];
  const { popularity } = buildMetrics(ties, 0).replay;
  // a1 takes o1-o3; a2 then prefers o4 (picked 0 times) over the others (picked once).
  const count = (id: string) => popularity.picks.find((p) => p.id === id)!.count;
  equal(count("fruit:o4"), 1);
  equal(popularity.neverPicked, 0);
});

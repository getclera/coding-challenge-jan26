// One test per scoring rule. Run with: pnpm test
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import type { FruitAttributes, FruitPreferences } from "./generateFruit.ts";
import {
  basketBaseline,
  countWishes,
  mutualScore,
  pickTopMatches,
  type PreferenceKey,
  rankCandidates,
  scoreDirection,
  scorePreference,
} from "./score.ts";

// A baseline fruit; each test overrides only the attribute it cares about.
const fruit = (overrides: Partial<FruitAttributes> = {}): FruitAttributes => ({
  size: 7,
  weight: 180,
  hasStem: true,
  hasLeaf: false,
  hasWorm: false,
  shineFactor: "shiny",
  hasChemicals: false,
  ...overrides,
});

const score = (key: PreferenceKey, wanted: FruitPreferences[PreferenceKey], attrs: FruitAttributes) =>
  scorePreference(key, wanted, attrs).score;

test("ranges: full credit inside, half one unit out, zero two or more out", () => {
  equal(score("size", { min: 5, max: 8 }, fruit({ size: 7 })), 1);
  equal(score("size", { min: 5, max: 8 }, fruit({ size: 9 })), 0.5);
  equal(score("size", { min: 5, max: 8 }, fruit({ size: 10 })), 0);
  equal(score("size", { min: 5, max: 8 }, fruit({ size: 14 })), 0);
});

test("ranges: min-only and max-only work", () => {
  equal(score("size", { min: 5 }, fruit({ size: 4 })), 0.5);
  equal(score("size", { max: 8 }, fruit({ size: 3 })), 1);
});

test("weight decays over 50 grams", () => {
  equal(score("weight", { max: 150 }, fruit({ weight: 175 })), 0.5);
  equal(score("weight", { min: 150 }, fruit({ weight: 100 })), 0);
});

test("unknown attribute gets half credit", () => {
  equal(score("hasWorm", false, fruit({ hasWorm: null })), 0.5);
  equal(score("size", { max: 8 }, fruit({ size: null })), 0.5);
  equal(score("shineFactor", "shiny", fruit({ shineFactor: null })), 0.5);
});

test("yes/no preferences are exact", () => {
  equal(score("hasWorm", false, fruit({ hasWorm: false })), 1);
  equal(score("hasWorm", false, fruit({ hasWorm: true })), 0);
  equal(score("hasStem", true, fruit({ hasStem: false })), 0);
});

test("shine: acceptable = 1, one step off = 0.5, two steps = 0, nearest level counts", () => {
  equal(score("shineFactor", "shiny", fruit({ shineFactor: "shiny" })), 1);
  equal(score("shineFactor", "shiny", fruit({ shineFactor: "neutral" })), 0.5);
  equal(score("shineFactor", "shiny", fruit({ shineFactor: "dull" })), 0);
  equal(score("shineFactor", ["dull", "extraShiny"], fruit({ shineFactor: "neutral" })), 0.5);
});

test("one side's score is the average of its preferences", () => {
  // worm 1, size 0.5 (9 vs max 8), shine 1 -> 2.5 / 3
  const s = scoreDirection({ hasWorm: false, size: { max: 8 }, shineFactor: "shiny" }, fruit({ size: 9 }));
  ok(Math.abs(s.score - 2.5 / 3) < 1e-9);
  equal(s.details.length, 3);
});

test("no preferences means open to anyone", () => {
  equal(scoreDirection({}, fruit()).score, 1);
});

test("harmonic mean: pulled toward the lower side", () => {
  equal(mutualScore(1, 0.3).toFixed(2), "0.46");
  ok(Math.abs(mutualScore(0.8, 0.8) - 0.8) < 1e-9); // equal sides give the same number back (within float rounding)
  equal(mutualScore(1, 0), 0);
  equal(mutualScore(0, 0), 0); // no divide-by-zero
});

test("ranking: a match both sides want beats a one-sided one", () => {
  const newcomer = { attributes: fruit(), preferences: { hasLeaf: true } };
  const oneSided = { id: "fruit:a", attributes: fruit({ hasLeaf: true }), preferences: { hasStem: false } };
  const twoSided = { id: "fruit:b", attributes: fruit({ hasLeaf: true }), preferences: { hasStem: true } };
  equal(rankCandidates(newcomer, [oneSided, twoSided])[0].candidateId, "fruit:b");
});

test("ranking: balanced beats lopsided at the same overall score", () => {
  // Lopsided: newcomer side 1.0, candidate side 0.6. Balanced: 0.75 and 0.75.
  const newcomer = { attributes: fruit(), preferences: { hasLeaf: true, size: { max: 8 } } };
  const lopsided = {
    id: "fruit:a",
    attributes: fruit({ hasLeaf: true, size: 7 }),
    preferences: { hasStem: true, hasWorm: false, hasChemicals: false, hasLeaf: true, shineFactor: "dull" as const },
  };
  const balanced = {
    id: "fruit:b",
    attributes: fruit({ hasLeaf: true, size: 9 }),
    preferences: { hasStem: true, size: { max: 6 } },
  };
  equal(rankCandidates(newcomer, [lopsided, balanced])[0].candidateId, "fruit:b");
});

test("ranking: exact ties fall back to id, so order never changes between runs", () => {
  const newcomer = { attributes: fruit(), preferences: {} };
  const twin = (id: string) => ({ id, attributes: fruit(), preferences: {} });
  const ids = rankCandidates(newcomer, [twin("fruit:z"), twin("fruit:a")]).map((m) => m.candidateId);
  equal(ids.join(","), "fruit:a,fruit:z");
});

test("must: never matched with a fruit that breaks it, whichever side said it", () => {
  const clean = { id: "fruit:clean", attributes: fruit(), preferences: {} };
  const wormy = { id: "fruit:wormy", attributes: fruit({ hasWorm: true }), preferences: {} };
  const picky = { attributes: fruit(), preferences: { hasWorm: false }, importance: { hasWorm: "must" as const } };
  equal(rankCandidates(picky, [clean, wormy]).map((m) => m.candidateId).join(","), "fruit:clean");

  const wormyNewcomer = { attributes: fruit({ hasWorm: true }), preferences: {} };
  const pickyCandidate = {
    id: "fruit:picky",
    attributes: fruit(),
    preferences: { hasWorm: false },
    importance: { hasWorm: "must" as const },
  };
  equal(rankCandidates(wormyNewcomer, [pickyCandidate, clean]).map((m) => m.candidateId).join(","), "fruit:clean");
});

test("must: an unknown value still shows, with half credit", () => {
  const picky = { attributes: fruit(), preferences: { hasWorm: false }, importance: { hasWorm: "must" as const } };
  const unknown = { id: "fruit:unknown", attributes: fruit({ hasWorm: null }), preferences: {} };
  const [match] = rankCandidates(picky, [unknown]);
  equal(match.candidateId, "fruit:unknown");
  equal(match.newcomerSide.score, 0.5);
});

test("must: works for any preference, and only when the fruit's words say must", () => {
  const stemless = { id: "fruit:stemless", attributes: fruit({ hasStem: false }), preferences: {} };
  const mustStem = { attributes: fruit(), preferences: { hasStem: true }, importance: { hasStem: "must" as const } };
  const strongStem = { attributes: fruit(), preferences: { hasStem: true }, importance: { hasStem: "strong" as const } };
  equal(rankCandidates(mustStem, [stemless]).length, 0);
  equal(rankCandidates(strongStem, [stemless]).length, 1); // not a must: still shown, scored 0 on stem
});

test("tiers weight the average: strong counts double, soft half, doesn't-mind not at all", () => {
  // Wants a stem (missing: 0) and a leaf (present: 1)
  const prefs = { hasStem: true, hasLeaf: true };
  const attrs = fruit({ hasStem: false, hasLeaf: true });
  equal(scoreDirection(prefs, attrs).score, 0.5); // no tiers = all normal = equal weights
  equal(scoreDirection(prefs, attrs, { hasStem: "strong", hasLeaf: "soft" }).score, 0.2); // (2*0 + 0.5*1) / 2.5
  equal(scoreDirection(prefs, attrs, { hasStem: "dontMind" }).score, 1); // only the leaf counts
});

test("only doesn't-mind preferences = open to anyone", () => {
  const side = scoreDirection({ hasChemicals: true }, fruit({ hasChemicals: false }), { hasChemicals: "dontMind" });
  equal(side.score, 1);
});

test("top matches skip 0% pairs: one side gets nothing it asked for", () => {
  const newcomer = { attributes: fruit(), preferences: { hasLeaf: true } };
  const noLeaf = { id: "fruit:a", attributes: fruit({ hasLeaf: false }), preferences: {} };
  const leaf = { id: "fruit:b", attributes: fruit({ hasLeaf: true }), preferences: {} };
  const ranking = rankCandidates(newcomer, [noLeaf, leaf]);
  equal(ranking.length, 2); // the full ranking still has everyone (the dashboard uses it)
  equal(pickTopMatches(ranking, 3).map((m) => m.candidateId).join(","), "fruit:b");
});

test("wishes are strict: near misses and unknowns aren't met, doesn't-mind isn't a wish", () => {
  const prefs = { size: { min: 5, max: 8 }, hasWorm: false, hasLeaf: true, hasStem: true };
  const attrs = fruit({ size: 9, hasWorm: null, hasLeaf: true, hasStem: false }); // near miss, unknown, met, missed
  const { details } = scoreDirection(prefs, attrs, { hasStem: "dontMind" });
  const wishes = countWishes(details);
  equal(wishes.total, 3); // the stem doesn't count: the fruit said it doesn't mind
  equal(wishes.met, 1); // only the leaf
});

test("random baseline: the average over the whole basket, dealbreaker pairs included", () => {
  const newcomer = { attributes: fruit(), preferences: { hasLeaf: true }, importance: { hasLeaf: "must" as const } };
  const leaf = { id: "fruit:a", attributes: fruit({ hasLeaf: true }), preferences: {} };
  const noLeaf = { id: "fruit:b", attributes: fruit({ hasLeaf: false }), preferences: {} };
  equal(rankCandidates(newcomer, [leaf, noLeaf]).length, 1); // the matcher drops the dealbreaker pair...

  const baseline = basketBaseline(newcomer, [leaf, noLeaf])!;
  equal(baseline.basketSize, 2); // ...random can still land on it
  equal(baseline.mutual, 0.5); // (1 + 0) / 2
  equal(baseline.wishesMet, 0.5); // 1 wish met with the leaf, 0 without
  equal(baseline.wishesTotal, 1); // the candidates have no wishes
  equal(baseline.bothHappy, 0.5); // the leaf pair
  equal(baseline.oneSided, 0.5); // no leaf: the newcomer is unhappy, the candidate (no wishes) is fine
  equal(baseline.bothUnhappy, 0);
});

test("random baseline: an empty basket has none", () => {
  equal(basketBaseline({ attributes: fruit(), preferences: {} }, []), null);
});

test("ties: an equally good match goes to the less-picked fruit, then id", () => {
  const newcomer = { attributes: fruit(), preferences: {} };
  const twin = (id: string, picks: number) => ({ id, attributes: fruit(), preferences: {}, picks });
  const ids = rankCandidates(newcomer, [twin("fruit:a", 5), twin("fruit:b", 0), twin("fruit:c", 0)]).map((m) => m.candidateId);
  equal(ids.join(","), "fruit:b,fruit:c,fruit:a");
});

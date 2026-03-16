/**
 * Tests for Fruit Matching Engine
 *
 * Run with:
 *   npx deno test supabase/functions/_shared/matchFruit.test.ts
 */

import {
  assertEquals,
  assertAlmostEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

import {
  scoreRange,
  scoreBoolean,
  scoreEnum,
  filterCandidates,
  computeDirectionalScore,
  harmonicMean,
  matchFruit,
  type FruitRecord,
} from "./matchFruit.ts";

import type { Fruit, FruitAttributes, FruitPreferences } from "./generateFruit.ts";

// ============================================================================
// Helpers
// ============================================================================

function makeFruitRecord(
  type: "apple" | "orange",
  attrs: Partial<FruitAttributes>,
  prefs: FruitPreferences = {},
  id = `${type}:test`,
): FruitRecord {
  return {
    id,
    type,
    attributes: {
      size: 7,
      weight: 180,
      hasStem: true,
      hasLeaf: false,
      hasWorm: false,
      shineFactor: "shiny",
      hasChemicals: false,
      ...attrs,
    },
    preferences: prefs,
  };
}

function makeFruit(
  type: "apple" | "orange",
  attrs: Partial<FruitAttributes>,
  prefs: FruitPreferences = {},
): Fruit {
  return {
    type,
    attributes: {
      size: 7,
      weight: 180,
      hasStem: true,
      hasLeaf: false,
      hasWorm: false,
      shineFactor: "shiny",
      hasChemicals: false,
      ...attrs,
    },
    preferences: prefs,
  };
}

// ============================================================================
// scoreRange Tests
// ============================================================================

Deno.test("scoreRange - no preference returns 1.0", () => {
  assertEquals(scoreRange(undefined, 5), 1.0);
  assertEquals(scoreRange({}, 5), 1.0);
});

Deno.test("scoreRange - within range returns 1.0", () => {
  assertEquals(scoreRange({ min: 3, max: 10 }, 5), 1.0);
  assertEquals(scoreRange({ min: 3, max: 10 }, 3), 1.0);  // at boundary
  assertEquals(scoreRange({ min: 3, max: 10 }, 10), 1.0); // at boundary
});

Deno.test("scoreRange - outside range decays linearly", () => {
  const score = scoreRange({ min: 5, max: 10 }, 3);
  assert(score > 0, "Should be > 0 (within decay margin)");
  assert(score < 1.0, "Should be < 1.0 (outside range)");
});

Deno.test("scoreRange - far outside range returns 0.0", () => {
  const score = scoreRange({ min: 5, max: 10 }, 0);
  assertEquals(score, 0.0);
});

Deno.test("scoreRange - null attribute returns 0.5", () => {
  assertEquals(scoreRange({ min: 5, max: 10 }, null), 0.5);
});

Deno.test("scoreRange - min only", () => {
  assertEquals(scoreRange({ min: 5 }, 7), 1.0);
  assert(scoreRange({ min: 5 }, 4) < 1.0);
});

Deno.test("scoreRange - max only", () => {
  assertEquals(scoreRange({ max: 10 }, 8), 1.0);
  assert(scoreRange({ max: 10 }, 12) < 1.0);
});

// ============================================================================
// scoreBoolean Tests
// ============================================================================

Deno.test("scoreBoolean - no preference returns 1.0", () => {
  assertEquals(scoreBoolean(undefined, true), 1.0);
  assertEquals(scoreBoolean(undefined, false), 1.0);
  assertEquals(scoreBoolean(undefined, null), 1.0);
});

Deno.test("scoreBoolean - match returns 1.0", () => {
  assertEquals(scoreBoolean(true, true), 1.0);
  assertEquals(scoreBoolean(false, false), 1.0);
});

Deno.test("scoreBoolean - mismatch returns 0.0", () => {
  assertEquals(scoreBoolean(true, false), 0.0);
  assertEquals(scoreBoolean(false, true), 0.0);
});

Deno.test("scoreBoolean - null attribute returns 0.5", () => {
  assertEquals(scoreBoolean(true, null), 0.5);
  assertEquals(scoreBoolean(false, null), 0.5);
});

// ============================================================================
// scoreEnum Tests
// ============================================================================

Deno.test("scoreEnum - no preference returns 1.0", () => {
  assertEquals(scoreEnum(undefined, "shiny"), 1.0);
});

Deno.test("scoreEnum - exact match returns 1.0", () => {
  assertEquals(scoreEnum("shiny", "shiny"), 1.0);
});

Deno.test("scoreEnum - array exact match returns 1.0", () => {
  assertEquals(scoreEnum(["dull", "shiny"], "shiny"), 1.0);
});

Deno.test("scoreEnum - adjacent returns 0.5", () => {
  // "shiny" is adjacent to "neutral" and "extraShiny"
  assertEquals(scoreEnum("shiny", "neutral"), 0.5);
  assertEquals(scoreEnum("shiny", "extraShiny"), 0.5);
});

Deno.test("scoreEnum - non-adjacent returns 0.0", () => {
  // "dull" is 2 levels from "shiny"
  assertEquals(scoreEnum("shiny", "dull"), 0.0);
  // "extraShiny" is 3 levels from "dull"
  assertEquals(scoreEnum("dull", "extraShiny"), 0.0);
});

Deno.test("scoreEnum - null attribute returns 0.5", () => {
  assertEquals(scoreEnum("shiny", null), 0.5);
});

// ============================================================================
// filterCandidates Tests
// ============================================================================

Deno.test("filterCandidates - rejects on boolean dealbreaker", () => {
  const prefs: FruitPreferences = { hasWorm: false };
  const candidates: FruitRecord[] = [
    makeFruitRecord("orange", { hasWorm: true }, {}, "orange:1"),
    makeFruitRecord("orange", { hasWorm: false }, {}, "orange:2"),
    makeFruitRecord("orange", { hasWorm: null }, {}, "orange:3"),
  ];

  const result = filterCandidates(prefs, candidates);
  assertEquals(result.length, 2);
  assert(result.some((r) => r.id === "orange:2"));
  assert(result.some((r) => r.id === "orange:3")); // null gets benefit of doubt
});

Deno.test("filterCandidates - keeps all when no boolean prefs", () => {
  const prefs: FruitPreferences = { size: { min: 5 } };
  const candidates: FruitRecord[] = [
    makeFruitRecord("orange", { hasWorm: true }, {}, "orange:1"),
    makeFruitRecord("orange", { hasWorm: false }, {}, "orange:2"),
  ];

  const result = filterCandidates(prefs, candidates);
  assertEquals(result.length, 2);
});

Deno.test("filterCandidates - multiple boolean dealbreakers", () => {
  const prefs: FruitPreferences = { hasWorm: false, hasChemicals: false };
  const candidates: FruitRecord[] = [
    makeFruitRecord("orange", { hasWorm: true, hasChemicals: false }, {}, "orange:1"),
    makeFruitRecord("orange", { hasWorm: false, hasChemicals: true }, {}, "orange:2"),
    makeFruitRecord("orange", { hasWorm: false, hasChemicals: false }, {}, "orange:3"),
  ];

  const result = filterCandidates(prefs, candidates);
  assertEquals(result.length, 1);
  assertEquals(result[0].id, "orange:3");
});

// ============================================================================
// harmonicMean Tests
// ============================================================================

Deno.test("harmonicMean - equal values", () => {
  assertAlmostEquals(harmonicMean(0.8, 0.8), 0.8, 0.001);
});

Deno.test("harmonicMean - different values", () => {
  const result = harmonicMean(0.6, 0.9);
  // HM = 2 * 0.6 * 0.9 / (0.6 + 0.9) = 1.08 / 1.5 = 0.72
  assertAlmostEquals(result, 0.72, 0.001);
});

Deno.test("harmonicMean - one zero returns 0", () => {
  assertEquals(harmonicMean(0, 0.9), 0);
  assertEquals(harmonicMean(0.9, 0), 0);
});

Deno.test("harmonicMean - both zero returns 0", () => {
  assertEquals(harmonicMean(0, 0), 0);
});

// ============================================================================
// computeDirectionalScore Tests
// ============================================================================

Deno.test("computeDirectionalScore - perfect match scores high", () => {
  const prefs: FruitPreferences = {
    size: { min: 5, max: 10 },
    hasWorm: false,
    shineFactor: "shiny",
  };

  const attrs: FruitAttributes = {
    size: 7,
    weight: 200,
    hasStem: true,
    hasLeaf: false,
    hasWorm: false,
    shineFactor: "shiny",
    hasChemicals: false,
  };

  const { score } = computeDirectionalScore(prefs, attrs);
  assert(score > 0.9, `Perfect match score should be > 0.9, got ${score}`);
});

Deno.test("computeDirectionalScore - no preferences scores 1.0", () => {
  const prefs: FruitPreferences = {};

  const attrs: FruitAttributes = {
    size: 7,
    weight: 200,
    hasStem: true,
    hasLeaf: false,
    hasWorm: true,
    shineFactor: "dull",
    hasChemicals: true,
  };

  const { score } = computeDirectionalScore(prefs, attrs);
  assertAlmostEquals(score, 1.0, 0.001);
});

Deno.test("computeDirectionalScore - returns correct dimension count", () => {
  const prefs: FruitPreferences = { size: { min: 5 } };
  const attrs: FruitAttributes = {
    size: 7, weight: 200, hasStem: true, hasLeaf: false,
    hasWorm: false, shineFactor: "shiny", hasChemicals: false,
  };

  const { dimensions } = computeDirectionalScore(prefs, attrs);
  assertEquals(dimensions.length, 7);
});

// ============================================================================
// matchFruit Integration Tests
// ============================================================================

Deno.test("matchFruit - returns sorted results", () => {
  const apple = makeFruit("apple", {
    size: 7, weight: 180, hasWorm: false, shineFactor: "shiny",
  }, {
    size: { min: 6, max: 10 },
    hasWorm: false,
    shineFactor: "shiny",
  });

  const candidates: FruitRecord[] = [
    // Good match: right size, no worm, shiny
    makeFruitRecord("orange", {
      size: 8, weight: 200, hasWorm: false, shineFactor: "shiny",
    }, { size: { min: 5, max: 9 }, hasWorm: false }, "orange:good"),
    // Poor match: worm (should be filtered)
    makeFruitRecord("orange", {
      size: 7, weight: 180, hasWorm: true, shineFactor: "shiny",
    }, {}, "orange:worm"),
    // Medium match: right size but dull
    makeFruitRecord("orange", {
      size: 7, weight: 180, hasWorm: false, shineFactor: "dull",
    }, { hasWorm: false }, "orange:dull"),
  ];

  const results = matchFruit(apple, candidates);

  // The wormy one should be filtered out
  assert(!results.some((r) => r.candidateId === "orange:worm"),
    "Wormy candidate should be filtered");

  // Good match should rank above dull one
  assert(results.length >= 2, "Should have at least 2 results");
  assertEquals(results[0].candidateId, "orange:good");

  // All scores should be between 0 and 1
  for (const r of results) {
    assert(r.mutualScore >= 0 && r.mutualScore <= 1.0);
    assert(r.appleToOrangeScore >= 0 && r.appleToOrangeScore <= 1.0);
    assert(r.orangeToAppleScore >= 0 && r.orangeToAppleScore <= 1.0);
  }
});

Deno.test("matchFruit - respects topK parameter", () => {
  const apple = makeFruit("apple", {}, {});

  const candidates: FruitRecord[] = Array.from({ length: 10 }, (_, i) =>
    makeFruitRecord("orange", { size: 5 + i }, {}, `orange:${i}`)
  );

  const results = matchFruit(apple, candidates, 3);
  assertEquals(results.length, 3);
});

Deno.test("matchFruit - empty candidates returns empty", () => {
  const apple = makeFruit("apple", {}, {});
  const results = matchFruit(apple, []);
  assertEquals(results.length, 0);
});

Deno.test("matchFruit - all filtered returns empty", () => {
  const apple = makeFruit("apple", {}, { hasWorm: false });
  const candidates: FruitRecord[] = [
    makeFruitRecord("orange", { hasWorm: true }, {}, "orange:1"),
    makeFruitRecord("orange", { hasWorm: true }, {}, "orange:2"),
  ];

  const results = matchFruit(apple, candidates);
  assertEquals(results.length, 0);
});

Deno.test("matchFruit - mutual scoring is bilateral", () => {
  // Apple likes big oranges, orange likes small apples
  // Apple IS small, orange IS big → good mutual match
  const apple = makeFruit("apple", {
    size: 4, weight: 100,
  }, {
    size: { min: 8, max: 12 },
  });

  const orangeGood = makeFruitRecord("orange", {
    size: 10, weight: 250,
  }, {
    size: { min: 3, max: 6 }, // prefers small → apple (size 4) is good!
  }, "orange:good");

  const orangeBad = makeFruitRecord("orange", {
    size: 10, weight: 250,
  }, {
    size: { min: 8, max: 12 }, // prefers big → apple (size 4) is bad
  }, "orange:bad");

  const results = matchFruit(apple, [orangeGood, orangeBad]);

  // orangeGood should rank higher because of better mutual score
  assertEquals(results[0].candidateId, "orange:good");
  assert(results[0].mutualScore > results[1].mutualScore);
});

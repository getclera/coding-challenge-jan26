import { assertEquals } from "std/assert";
import {
  scoreNumericRange,
  scoreBooleanMatch,
  scoreShineMatch,
  scoreOneDirection,
  scoreMutual,
  rankCandidates,
} from "./scoring.ts";
import type { Fruit } from "./generateFruit.ts";

const round = (n: number, decimals = 3) =>
  Math.round(n * 10 ** decimals) / 10 ** decimals;

// ==========================================================================
// scoreNumericRange
// ==========================================================================

Deno.test("scoreNumericRange - inside range returns 1.0", () => {
  assertEquals(scoreNumericRange(7, { min: 5, max: 10 }), 1.0);
  assertEquals(scoreNumericRange(5, { min: 5, max: 10 }), 1.0);
  assertEquals(scoreNumericRange(10, { min: 5, max: 10 }), 1.0);
});

Deno.test("scoreNumericRange - outside range falls off", () => {
  assertEquals(round(scoreNumericRange(11, { min: 5, max: 10 })), 0.8);
  assertEquals(round(scoreNumericRange(15, { min: 5, max: 10 })), 0);
  assertEquals(round(scoreNumericRange(4, { min: 5, max: 10 })), 0.8);
});

Deno.test("scoreNumericRange - min only", () => {
  assertEquals(scoreNumericRange(10, { min: 5 }), 1.0);
  assertEquals(scoreNumericRange(5, { min: 5 }), 1.0);
  assertEquals(round(scoreNumericRange(4, { min: 5 })), 0.8);
  assertEquals(scoreNumericRange(0, { min: 5 }), 0.0);
});

Deno.test("scoreNumericRange - max only", () => {
  assertEquals(scoreNumericRange(5, { max: 10 }), 1.0);
  assertEquals(scoreNumericRange(10, { max: 10 }), 1.0);
  assertEquals(round(scoreNumericRange(11, { max: 10 })), 0.9);
  assertEquals(scoreNumericRange(20, { max: 10 }), 0.0);
});

Deno.test("scoreNumericRange - null value returns 0.5", () => {
  assertEquals(scoreNumericRange(null, { min: 5, max: 10 }), 0.5);
});

// ==========================================================================
// scoreBooleanMatch
// ==========================================================================

Deno.test("scoreBooleanMatch - match returns 1.0", () => {
  assertEquals(scoreBooleanMatch(true, true), 1.0);
  assertEquals(scoreBooleanMatch(false, false), 1.0);
});

Deno.test("scoreBooleanMatch - mismatch returns 0.0", () => {
  assertEquals(scoreBooleanMatch(true, false), 0.0);
  assertEquals(scoreBooleanMatch(false, true), 0.0);
});

Deno.test("scoreBooleanMatch - null returns 0.5", () => {
  assertEquals(scoreBooleanMatch(null, true), 0.5);
  assertEquals(scoreBooleanMatch(null, false), 0.5);
});

// ==========================================================================
// scoreShineMatch
// ==========================================================================

Deno.test("scoreShineMatch - single value match", () => {
  assertEquals(scoreShineMatch("shiny", "shiny"), 1.0);
  assertEquals(scoreShineMatch("dull", "shiny"), 0.0);
});

Deno.test("scoreShineMatch - array match", () => {
  assertEquals(scoreShineMatch("shiny", ["shiny", "extraShiny"]), 1.0);
  assertEquals(scoreShineMatch("extraShiny", ["shiny", "extraShiny"]), 1.0);
  assertEquals(scoreShineMatch("dull", ["shiny", "extraShiny"]), 0.0);
});

Deno.test("scoreShineMatch - null returns 0.5", () => {
  assertEquals(scoreShineMatch(null, "shiny"), 0.5);
  assertEquals(scoreShineMatch(null, ["shiny", "extraShiny"]), 0.5);
});

// ==========================================================================
// scoreOneDirection
// ==========================================================================

Deno.test("scoreOneDirection - no preferences returns 1.0", () => {
  const seeker: Fruit = {
    type: "apple",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
    preferences: {},
  };
  const candidate: Fruit = {
    type: "orange",
    attributes: { size: 5, weight: 100, hasStem: false, hasLeaf: false, hasWorm: true, shineFactor: "dull", hasChemicals: true },
    preferences: {},
  };
  assertEquals(scoreOneDirection(seeker, candidate), 1.0);
});

Deno.test("scoreOneDirection - perfect match returns 1.0", () => {
  const seeker: Fruit = {
    type: "apple",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
    preferences: { size: { min: 5, max: 10 }, hasWorm: false, shineFactor: "shiny" },
  };
  const candidate: Fruit = {
    type: "orange",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
    preferences: {},
  };
  assertEquals(scoreOneDirection(seeker, candidate), 1.0);
});

Deno.test("scoreOneDirection - worm mismatch has double weight", () => {
  const seeker: Fruit = {
    type: "apple",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
    preferences: { hasWorm: false, hasStem: true },
  };
  const candidateWithWorm: Fruit = {
    type: "orange",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: true, shineFactor: "shiny", hasChemicals: false },
    preferences: {},
  };
  // hasStem: 1.0 (weight 1), hasWorm: 0.0 (weight 2) → 1/3
  assertEquals(round(scoreOneDirection(seeker, candidateWithWorm)), round(1 / 3));
});

// ==========================================================================
// scoreMutual
// ==========================================================================

Deno.test("scoreMutual - geometric mean", () => {
  assertEquals(scoreMutual(1.0, 1.0), 1.0);
  assertEquals(scoreMutual(0.0, 1.0), 0.0);
  assertEquals(round(scoreMutual(0.64, 1.0)), 0.8);
});

// ==========================================================================
// rankCandidates
// ==========================================================================

Deno.test("rankCandidates - returns top N sorted by mutualScore", () => {
  const seeker: Fruit = {
    type: "apple",
    attributes: { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
    preferences: { hasWorm: false, shineFactor: "shiny" },
  };

  const candidates = [
    {
      id: "orange:1",
      type: "orange" as const,
      attributes: { size: 6, weight: 150, hasStem: false, hasLeaf: false, hasWorm: true, shineFactor: "dull" as const, hasChemicals: false },
      preferences: { hasWorm: false },
    },
    {
      id: "orange:2",
      type: "orange" as const,
      attributes: { size: 8, weight: 200, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny" as const, hasChemicals: false },
      preferences: { shineFactor: "shiny" as const },
    },
    {
      id: "orange:3",
      type: "orange" as const,
      attributes: { size: 5, weight: 120, hasStem: false, hasLeaf: false, hasWorm: false, shineFactor: "shiny" as const, hasChemicals: false },
      preferences: {},
    },
    {
      id: "orange:4",
      type: "orange" as const,
      attributes: { size: 9, weight: 250, hasStem: true, hasLeaf: true, hasWorm: false, shineFactor: "extraShiny" as const, hasChemicals: false },
      preferences: { size: { min: 6, max: 8 }, hasWorm: false },
    },
  ];

  const results = rankCandidates(seeker, candidates, 3);

  assertEquals(results.length, 3);
  assertEquals(results[0].id, "orange:2");
  for (let i = 0; i < results.length - 1; i++) {
    assertEquals(results[i].mutualScore >= results[i + 1].mutualScore, true);
  }
});

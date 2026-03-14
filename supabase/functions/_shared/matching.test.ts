/**
 * Matching Algorithm Tests
 *
 * Run with: deno test --allow-net matching.test.ts
 */

import {
  assertEquals,
  assertGreaterOrEqual,
  assertLessOrEqual,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  calculateCompatibilityScore,
  calculateMatch,
  findBestMatches,
  type Fruit,
} from "./matching.ts";

// ============================================================================
// Test Helpers
// ============================================================================

const createApple = (
  attributes: Partial<Fruit["attributes"]>,
  preferences: Partial<Fruit["preferences"]>
): Fruit => ({
  type: "apple",
  attributes: {
    size: null,
    weight: null,
    hasStem: null,
    hasLeaf: null,
    hasWorm: null,
    shineFactor: null,
    hasChemicals: null,
    ...attributes,
  },
  preferences,
});

const createOrange = (
  attributes: Partial<Fruit["attributes"]>,
  preferences: Partial<Fruit["preferences"]>
): Fruit => ({
  type: "orange",
  attributes: {
    size: null,
    weight: null,
    hasStem: null,
    hasLeaf: null,
    hasWorm: null,
    shineFactor: null,
    hasChemicals: null,
    ...attributes,
  },
  preferences,
});

// ============================================================================
// Compatibility Score Tests
// ============================================================================

Deno.test("Compatibility Score Calculation", async (t) => {
  await t.step("should return 100 for no preferences", () => {
    const result = calculateCompatibilityScore(
      { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
      {} // No preferences
    );
    assertEquals(result.score, 100);
    assertEquals(result.evaluated, 0);
  });

  await t.step("should return 100 when all preferences are satisfied", () => {
    const result = calculateCompatibilityScore(
      { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
      {
        size: { min: 5, max: 10 },
        hasStem: true,
        hasWorm: false,
      }
    );
    assertEquals(result.score, 100);
    assertEquals(result.evaluated, 3);
  });

  await t.step("should return 0 when no preferences are satisfied", () => {
    const result = calculateCompatibilityScore(
      { size: 3, weight: 100, hasStem: false, hasLeaf: false, hasWorm: true, shineFactor: "dull", hasChemicals: true },
      {
        size: { min: 8 }, // Wants >= 8, has 3
        hasStem: true,    // Wants true, has false
        hasWorm: false,   // Wants false, has true
      }
    );
    assertEquals(result.score, 0);
    assertEquals(result.evaluated, 3);
  });

  await t.step("should return 50 for half satisfied preferences", () => {
    const result = calculateCompatibilityScore(
      { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
      {
        size: { min: 5, max: 10 }, // Satisfied
        hasWorm: true,              // Not satisfied (has false, wants true)
      }
    );
    assertEquals(result.score, 50);
    assertEquals(result.evaluated, 2);
  });

  await t.step("should handle null values with neutral score (0.5)", () => {
    const result = calculateCompatibilityScore(
      { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null },
      {
        size: { min: 5 },
        hasWorm: false,
      }
    );
    // Both preferences get 0.5 (neutral for null), so (0.5 + 0.5) / 2 = 0.5 = 50%
    assertEquals(result.score, 50);
    assertEquals(result.evaluated, 2);
  });

  await t.step("should handle size range preferences", () => {
    // Min only
    assertEquals(
      calculateCompatibilityScore(
        { size: 8, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null },
        { size: { min: 5 } }
      ).score,
      100
    );

    // Max only
    assertEquals(
      calculateCompatibilityScore(
        { size: 3, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null },
        { size: { max: 10 } }
      ).score,
      100
    );

    // Both
    assertEquals(
      calculateCompatibilityScore(
        { size: 7, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null },
        { size: { min: 5, max: 10 } }
      ).score,
      100
    );

    // Out of range
    assertEquals(
      calculateCompatibilityScore(
        { size: 12, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null },
        { size: { min: 5, max: 10 } }
      ).score,
      0
    );
  });

  await t.step("should handle shine factor array preferences", () => {
    // Single acceptable value - match
    assertEquals(
      calculateCompatibilityScore(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: "shiny", hasChemicals: null },
        { shineFactor: "shiny" }
      ).score,
      100
    );

    // Single acceptable value - no match
    assertEquals(
      calculateCompatibilityScore(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: "dull", hasChemicals: null },
        { shineFactor: "shiny" }
      ).score,
      0
    );

    // Multiple acceptable values - match
    assertEquals(
      calculateCompatibilityScore(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: "shiny", hasChemicals: null },
        { shineFactor: ["shiny", "extraShiny"] }
      ).score,
      100
    );

    // Multiple acceptable values - no match
    assertEquals(
      calculateCompatibilityScore(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: "dull", hasChemicals: null },
        { shineFactor: ["shiny", "extraShiny"] }
      ).score,
      0
    );
  });
});

// ============================================================================
// Bidirectional Matching Tests
// ============================================================================

Deno.test("Bidirectional Match Calculation", async (t) => {
  await t.step("should calculate match in both directions", () => {
    const apple = createApple(
      { size: 7, hasStem: true, hasWorm: false },
      { size: { min: 6, max: 9 }, hasWorm: false }
    );

    const orange = createOrange(
      { size: 8, hasStem: false, hasWorm: false },
      { hasStem: true }
    );

    const match = calculateMatch(apple, orange);

    // Apple → Orange: orange has size 8 (in range 6-9) ✓, hasWorm false ✓ = 100%
    assertEquals(match.appleToOrangeScore, 100);

    // Orange → Apple: apple has hasStem true ✓ = 100%
    assertEquals(match.orangeToAppleScore, 100);

    // Mutual: (100 + 100) / 2 = 100
    assertEquals(match.mutualScore, 100);
  });

  await t.step("should handle asymmetric matches", () => {
    const apple = createApple(
      { size: 10, hasWorm: false },
      { size: { min: 5, max: 8 } } // Orange too big won't satisfy
    );

    const orange = createOrange(
      { size: 12, hasWorm: false },
      { hasWorm: false } // Apple satisfies this
    );

    const match = calculateMatch(apple, orange);

    // Apple → Orange: orange size 12 is NOT in range 5-8 = 0%
    assertEquals(match.appleToOrangeScore, 0);

    // Orange → Apple: apple hasWorm false ✓ = 100%
    assertEquals(match.orangeToAppleScore, 100);

    // Mutual: (0 + 100) / 2 = 50
    assertEquals(match.mutualScore, 50);
  });

  await t.step("should handle no preferences on both sides", () => {
    const apple = createApple(
      { size: 7 },
      {} // No preferences
    );

    const orange = createOrange(
      { size: 8 },
      {} // No preferences
    );

    const match = calculateMatch(apple, orange);

    // Both directions: no requirements = 100%
    assertEquals(match.appleToOrangeScore, 100);
    assertEquals(match.orangeToAppleScore, 100);
    assertEquals(match.mutualScore, 100);
  });
});

// ============================================================================
// Best Matches Tests
// ============================================================================

Deno.test("Finding Best Matches", async (t) => {
  await t.step("should return matches sorted by mutual score", () => {
    const apple = createApple(
      { size: 7, hasWorm: false },
      { size: { min: 6, max: 9 }, hasWorm: false }
    );

    const oranges = [
      createOrange({ size: 8, hasWorm: false }, {}), // Perfect match
      createOrange({ size: 5, hasWorm: false }, {}), // Size out of range
      createOrange({ size: 7, hasWorm: true }, {}),  // Has worm
      createOrange({ size: 9, hasWorm: false }, {}), // Good match
    ];

    const matches = findBestMatches(apple, oranges, 10);

    assertEquals(matches.length, 4);

    // First match should be the perfect one
    assertEquals(matches[0].fruit.attributes.size, 8);
    assertEquals(matches[0].fruit.attributes.hasWorm, false);
    assertEquals(matches[0].score.appleToOrangeScore, 100);

    // Scores should be descending
    for (let i = 0; i < matches.length - 1; i++) {
      assertGreaterOrEqual(
        matches[i].score.mutualScore,
        matches[i + 1].score.mutualScore
      );
    }
  });

  await t.step("should respect the limit parameter", () => {
    const apple = createApple({ size: 7 }, {});

    const oranges = Array.from({ length: 20 }, (_, i) =>
      createOrange({ size: i }, {})
    );

    const matches = findBestMatches(apple, oranges, 5);

    assertEquals(matches.length, 5);
  });

  await t.step("should work for orange seeking apples", () => {
    const orange = createOrange(
      { size: 8, hasWorm: false },
      { size: { min: 6, max: 10 } }
    );

    const apples = [
      createApple({ size: 7, hasWorm: false }, {}),  // In range
      createApple({ size: 12, hasWorm: false }, {}), // Out of range
      createApple({ size: 9, hasWorm: false }, {}),  // In range
    ];

    const matches = findBestMatches(orange, apples, 10);

    assertEquals(matches.length, 3);

    // Best matches should be those in range
    assertGreaterOrEqual(matches[0].score.orangeToAppleScore, matches[2].score.orangeToAppleScore);
  });

  await t.step("should handle empty candidate list", () => {
    const apple = createApple({ size: 7 }, { size: { min: 5 } });

    const matches = findBestMatches(apple, [], 10);

    assertEquals(matches.length, 0);
  });
});

// ============================================================================
// Edge Cases
// ============================================================================

Deno.test("Edge Cases", async (t) => {
  await t.step("should handle all null attributes", () => {
    const apple = createApple(
      {}, // All null
      { hasWorm: false }
    );

    const orange = createOrange(
      {}, // All null
      {}
    );

    const match = calculateMatch(apple, orange);

    // Apple → Orange: orange hasWorm is null, gets 0.5 score = 50%
    assertEquals(match.appleToOrangeScore, 50);

    // Orange → Apple: no preferences = 100%
    assertEquals(match.orangeToAppleScore, 100);

    // Mutual
    assertEquals(match.mutualScore, 75);
  });

  await t.step("should handle complex mixed preferences", () => {
    const apple = createApple(
      { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
      {
        size: { min: 6, max: 10 },
        weight: { min: 150 },
        hasWorm: false,
        shineFactor: ["shiny", "extraShiny"],
        hasChemicals: false,
      }
    );

    const orange = createOrange(
      { size: 8, weight: 200, hasStem: false, hasLeaf: true, hasWorm: false, shineFactor: "extraShiny", hasChemicals: false },
      {
        size: { max: 8 },
        hasStem: true,
        shineFactor: "shiny",
      }
    );

    const match = calculateMatch(apple, orange);

    // Verify scores are within valid range
    assertGreaterOrEqual(match.appleToOrangeScore, 0);
    assertLessOrEqual(match.appleToOrangeScore, 100);
    assertGreaterOrEqual(match.orangeToAppleScore, 0);
    assertLessOrEqual(match.orangeToAppleScore, 100);
    assertGreaterOrEqual(match.mutualScore, 0);
    assertLessOrEqual(match.mutualScore, 100);
  });
});

// ============================================================================
// Enhanced Metrics Tests
// ============================================================================

Deno.test("Enhanced Metrics (Completeness & Confidence)", async (t) => {
  await t.step("should calculate completeness correctly", () => {
    const match = calculateMatch(
      createApple(
        { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false },
        {}
      ),
      createOrange(
        { size: 8, weight: null, hasStem: null, hasWorm: false, shineFactor: null, hasChemicals: null }, // 3/7 filled
        {}
      )
    );

    // Apple: 7/7 = 100%
    assertEquals(match.appleCompleteness, 100);
    // Orange: 2/7 = ~28.6% (only size and hasWorm are non-null)
    assertGreaterOrEqual(match.orangeCompleteness, 28);
    assertLessOrEqual(match.orangeCompleteness, 29);
  });

  await t.step("should count preferences correctly", () => {
    const match = calculateMatch(
      createApple(
        { size: 7 },
        { size: { min: 5 }, hasWorm: false, shineFactor: "shiny" } // 3 preferences
      ),
      createOrange(
        { size: 8 },
        { hasStem: true } // 1 preference
      )
    );

    assertEquals(match.applePreferencesCount, 3);
    assertEquals(match.orangePreferencesCount, 1);
  });

  await t.step("should track evaluated preferences", () => {
    const match = calculateMatch(
      createApple(
        { size: 7, hasWorm: false },
        { size: { min: 5 }, hasWorm: false } // 2 preferences
      ),
      createOrange(
        { size: 8, hasWorm: false },
        { hasStem: true } // 1 preference
      )
    );

    assertEquals(match.applePreferencesEvaluated, 2); // Both checked
    assertEquals(match.orangePreferencesEvaluated, 1); // One checked
  });

  await t.step("should calculate match confidence correctly", () => {
    const match = calculateMatch(
      createApple(
        { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false }, // 100% complete
        { size: { min: 5 }, hasWorm: false } // 2 preferences
      ),
      createOrange(
        { size: 8, weight: 200, hasStem: false, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false }, // 100% complete
        { hasStem: true } // 1 preference
      )
    );

    // appleToOrange: orangeCompleteness (100) × appleCoverage (2) / 7 = 28.57
    // orangeToApple: appleCompleteness (100) × orangeCoverage (1) / 7 = 14.29
    // matchConfidence: (28.57 + 14.29) / 2 = 21.43

    assertGreaterOrEqual(match.matchConfidence, 21);
    assertLessOrEqual(match.matchConfidence, 22);
  });

  await t.step("should have low confidence with incomplete data", () => {
    const match = calculateMatch(
      createApple(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null }, // 0% complete
        { hasWorm: false } // 1 preference
      ),
      createOrange(
        { size: null, weight: null, hasStem: null, hasLeaf: null, hasWorm: null, shineFactor: null, hasChemicals: null }, // 0% complete
        {}
      )
    );

    // Both fruits completely unknown → confidence should be 0
    assertEquals(match.matchConfidence, 0);
  });

  await t.step("should have high confidence with complete data and many preferences", () => {
    const match = calculateMatch(
      createApple(
        { size: 7, weight: 180, hasStem: true, hasLeaf: false, hasWorm: false, shineFactor: "shiny", hasChemicals: false }, // 100% complete
        { size: { min: 5 }, weight: { min: 150 }, hasWorm: false, shineFactor: ["shiny", "extraShiny"], hasChemicals: false } // 5 preferences
      ),
      createOrange(
        { size: 8, weight: 200, hasStem: false, hasLeaf: true, hasWorm: false, shineFactor: "extraShiny", hasChemicals: false }, // 100% complete
        { size: { max: 10 }, hasStem: true, hasLeaf: true } // 3 preferences
      )
    );

    // appleToOrange: 100 × 5 / 7 = 71.43
    // orangeToApple: 100 × 3 / 7 = 42.86
    // matchConfidence: (71.43 + 42.86) / 2 = 57.14

    assertGreaterOrEqual(match.matchConfidence, 57);
    assertLessOrEqual(match.matchConfidence, 58);
  });
});

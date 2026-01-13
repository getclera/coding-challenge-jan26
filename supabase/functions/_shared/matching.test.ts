/**
 * Tests for Matching Logic
 *
 * Run from project root with:
 * deno test --config supabase/functions/_shared/deno.json
 * supabase/functions/_shared/matching.test.ts
 */

import {assertEquals} from "std/assert";
import {findBestMatches} from "./matching.ts";
import {FruitRecord} from "./surrealdb.ts";

const mockApple = (id: string, attributes: any, preferences: any): FruitRecord => ({
  id,
  attributes: {
    size: 7,
    weight: 150,
    hasStem: true,
    hasLeaf: false,
    hasWorm: false,
    shineFactor: "shiny",
    hasChemicals: false,
    ...attributes
  },
  preferences: {
    ...preferences
  }
});

Deno.test("findBestMatches should group by violations then score", () => {
  const seeker = mockApple("seeker", {}, {
    size: {min: 6, max: 8},
    hasWorm: false
  });

  const c1 = mockApple("c1", {size: 7, hasWorm: false}, {});
  const c4 = mockApple("c4", {size: 7.5, hasWorm: false}, {}); // 0 violations
  const c2 = mockApple("c2", {size: 5.9, hasWorm: false}, {}); // 1 violation (size)
  const c3 = mockApple("c3", {size: 7, hasWorm: true}, {}); // 1 violation (boolean)
  const c5 = mockApple("c5", {size: 5.0, hasWorm: true}, {}); // 2 violations

  const candidates = [c1, c2, c3, c4, c5];

  const matches = findBestMatches(seeker, candidates, 10);

  // New logic:
  // c1, c4: 0 violations. c1 has better size match (1.0 vs 1.0 actually, both are in range)
  // Wait, both c1 and c4 have 1.0 satisfaction for size because both are in [6, 8].
  // So they should have same score.

  // c2, c3: 1 violation. 
  // c2 satisfaction: size 5.9 is close to 6.0 (high satisfaction)
  // c3 satisfaction: hasWorm is boolean violation (0.1 satisfaction)
  // So c2 should be above c3.

  // c5: 2 violations. Should be last.

  assertEquals(matches[0].totalViolations, 0);
  assertEquals(matches[1].totalViolations, 0);
  assertEquals(matches[2].totalViolations, 1);
  assertEquals(matches[3].totalViolations, 1);
  assertEquals(matches[4].totalViolations, 2);

  assertEquals(matches[2].candidateId, "c2");
  assertEquals(matches[3].candidateId, "c3");
  assertEquals(matches[4].candidateId, "c5");
});

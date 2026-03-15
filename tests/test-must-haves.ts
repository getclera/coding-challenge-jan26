#!/usr/bin/env -S deno run --allow-net --allow-read

/**
 * Quick Test for Must-Haves Checking and Decision Matrix
 */

import { checkMustHaves } from "../supabase/functions/_shared/matching.ts";
import { makeMatchDecision } from "../supabase/functions/_shared/decision-matrix.ts";
import type { FruitAttributes } from "../supabase/functions/_shared/db.ts";

console.log("🧪 Testing Must-Haves Checking...\n");

// Test 1: All must-haves passed
console.log("Test 1: All must-haves satisfied");
const candidateAttrs1: FruitAttributes = {
  size: 7.2,
  weight: 150,
  hasStem: true,
  hasLeaf: false,
  hasWorm: false,  // ✓ Satisfies requirement
  shineFactor: "shiny",
  hasChemicals: false,
};

const mustHaves1 = {
  hasWorm: false,  // Required: no worm
};

const result1 = checkMustHaves(candidateAttrs1, mustHaves1);
console.log("  Result:", result1);
console.log("  ✅ Expected: passed = true\n");

// Test 2: Must-have failed (wrong value)
console.log("Test 2: Must-have failed (hasWorm = true when false required)");
const candidateAttrs2: FruitAttributes = {
  ...candidateAttrs1,
  hasWorm: true,  // ✗ FAILS requirement
};

const result2 = checkMustHaves(candidateAttrs2, mustHaves1);
console.log("  Result:", result2);
console.log("  ✅ Expected: passed = false, failed includes hasWorm\n");

// Test 3: Must-have failed (missing data)
console.log("Test 3: Must-have failed (hasWorm = null)");
const candidateAttrs3: FruitAttributes = {
  ...candidateAttrs1,
  hasWorm: null,  // ✗ FAILS (null not acceptable for must-haves)
};

const result3 = checkMustHaves(candidateAttrs3, mustHaves1);
console.log("  Result:", result3);
console.log("  ✅ Expected: passed = false, failed includes hasWorm with actual=null\n");

// Test 4: Decision matrix with must-haves pass
console.log("Test 4: Decision matrix - must-haves passed");
const decision1 = makeMatchDecision(
  85,    // Good score
  90,    // Good completeness
  candidateAttrs1,
  {},
  candidateAttrs1,
  {},
  true,  // Must-haves passed
  undefined
);
console.log("  Decision:", {
  action: decision1.action,
  mustHavesPassed: decision1.mustHavesPassed,
  showToUser: decision1.showToUser,
  priority: decision1.priority,
});
console.log("  ✅ Expected: action = STRONG_RECOMMEND, mustHavesPassed = true\n");

// Test 5: Decision matrix with must-haves fail
console.log("Test 5: Decision matrix - must-haves failed");
const decision2 = makeMatchDecision(
  85,    // Good score (doesn't matter - should still REJECT)
  90,    // Good completeness (doesn't matter - should still REJECT)
  candidateAttrs2,
  {},
  candidateAttrs1,
  {},
  false,  // Must-haves FAILED
  { failed: [{ key: "hasWorm", required: false, actual: true }] }
);
console.log("  Decision:", {
  action: decision2.action,
  mustHavesPassed: decision2.mustHavesPassed,
  showToUser: decision2.showToUser,
  priority: decision2.priority,
  icon: decision2.icon,
});
console.log("  ✅ Expected: action = REJECT, mustHavesPassed = false, showToUser = false, priority = 99\n");

console.log("🎉 All tests completed!");

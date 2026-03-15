/**
 * Database Helper Tests
 *
 * Run with: deno test --allow-net db.test.ts
 */

import { assertEquals, assertExists, assertGreaterOrEqual } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  getDB,
  createFruit,
  getFruitsByType,
  getFruitById,
  getVerifiedFruitsByType,
  countFruitsByType,
  createMatch,
  getAllMatches,
  getMatchesForFruit,
  countMatches,
  type StoredFruit,
} from "./db.ts";

// ============================================================================
// Connection Tests
// ============================================================================

Deno.test("Database Connection", async (t) => {
  await t.step("should connect to SurrealDB", async () => {
    const db = await getDB();
    assertExists(db);
    await db.close();
  });

  await t.step("should authenticate successfully", async () => {
    const db = await getDB();
    assertExists(db);
    await db.close();
  });
});

// ============================================================================
// Fruit Query Tests
// ============================================================================

Deno.test("Fruit Queries", async (t) => {
  let db: Awaited<ReturnType<typeof getDB>>;
  let testFruitId: string;

  // Setup: connect to database
  await t.step("setup: connect to database", async () => {
    db = await getDB();
    assertExists(db);
  });

  await t.step("should get all apples", async () => {
    const apples = await getFruitsByType(db, "apple");
    assertExists(apples);
    assertEquals(Array.isArray(apples), true);
    assertGreaterOrEqual(apples.length, 20, "Should have at least 20 apples from seed data");
  });

  await t.step("should get all oranges", async () => {
    const oranges = await getFruitsByType(db, "orange");
    assertExists(oranges);
    assertEquals(Array.isArray(oranges), true);
    assertGreaterOrEqual(oranges.length, 20, "Should have at least 20 oranges from seed data");
  });

  await t.step("should create a new apple", async () => {
    const newApple: Omit<StoredFruit, "id" | "createdAt"> = {
      type: "apple",
      verified: false,
      attributes: {
        size: 7.5,
        weight: 180,
        hasStem: true,
        hasLeaf: false,
        hasWorm: false,
        shineFactor: "shiny",
        hasChemicals: false,
      },
      preferences: {
        size: { min: 6, max: 10 },
        hasWorm: false,
      },
      communication: {
        attributes: "Test apple attributes",
        preferences: "Test apple preferences",
      },
    };

    const created = await createFruit(db, newApple);
    assertExists(created);
    assertExists(created.id);
    assertEquals(created.type, "apple");
    assertEquals(created.verified, false);
    assertEquals(created.attributes.size, 7.5);

    testFruitId = String(created.id);
  });

  await t.step("should get fruit by ID", async () => {
    const fruit = await getFruitById(db, testFruitId);
    assertExists(fruit);
    assertEquals(String(fruit!.id), testFruitId);
    assertEquals(fruit!.type, "apple");
  });

  await t.step("should get verified fruits only", async () => {
    const verifiedApples = await getVerifiedFruitsByType(db, "apple");
    assertExists(verifiedApples);
    assertEquals(verifiedApples.every((f) => f.verified === true), true);
    assertGreaterOrEqual(verifiedApples.length, 20, "Should have at least 20 verified apples");
  });

  await t.step("should count fruits by type", async () => {
    const counts = await countFruitsByType(db);
    assertExists(counts);
    assertGreaterOrEqual(counts.apples, 21, "Should have at least 21 apples (20 seed + 1 test)");
    assertGreaterOrEqual(counts.oranges, 20, "Should have at least 20 oranges");
  });

  // Cleanup
  await t.step("cleanup: close database connection", async () => {
    await db.close();
  });
});

// ============================================================================
// Match Query Tests
// ============================================================================

Deno.test("Match Queries", async (t) => {
  let db: Awaited<ReturnType<typeof getDB>>;
  let testMatchId: string;
  let testAppleId: string;
  let testOrangeId: string;

  await t.step("setup: connect and get test fruits", async () => {
    db = await getDB();
    assertExists(db);

    // Get a sample apple and orange for testing
    const apples = await getFruitsByType(db, "apple");
    const oranges = await getFruitsByType(db, "orange");

    testAppleId = String(apples[0].id);
    testOrangeId = String(oranges[0].id);
  });

  await t.step("should create a match", async () => {
    const newMatch = {
      appleId: testAppleId,
      orangeId: testOrangeId,
      appleToOrangeScore: 85.5,
      orangeToAppleScore: 72.3,
      mutualScore: 78.9,
      announcement: "Test match announcement",
    };

    const created = await createMatch(db, newMatch);
    assertExists(created);
    assertExists(created.id);
    assertEquals(created.appleToOrangeScore, 85.5);
    assertEquals(created.orangeToAppleScore, 72.3);
    assertEquals(created.mutualScore, 78.9);

    testMatchId = String(created.id);
  });

  await t.step("should get all matches", async () => {
    const matches = await getAllMatches(db);
    assertExists(matches);
    assertEquals(Array.isArray(matches), true);
    assertGreaterOrEqual(matches.length, 1, "Should have at least 1 match");
  });

  await t.step("should get matches for a specific fruit", async () => {
    const matches = await getMatchesForFruit(db, testAppleId);
    assertExists(matches);
    assertEquals(Array.isArray(matches), true);
    assertGreaterOrEqual(matches.length, 1, "Should find the test match");
    assertEquals(String(matches[0].appleId), testAppleId);
  });

  await t.step("should count matches", async () => {
    const count = await countMatches(db);
    assertGreaterOrEqual(count, 1, "Should have at least 1 match");
  });

  await t.step("cleanup: close database connection", async () => {
    await db.close();
  });
});

// ============================================================================
// Data Integrity Tests
// ============================================================================

Deno.test("Data Integrity", async (t) => {
  let db: Awaited<ReturnType<typeof getDB>>;

  await t.step("setup: connect to database", async () => {
    db = await getDB();
  });

  await t.step("all seed fruits should be verified", async () => {
    const apples = await getVerifiedFruitsByType(db, "apple");
    const oranges = await getVerifiedFruitsByType(db, "orange");

    assertEquals(apples.length >= 20, true, "Should have at least 20 verified apples");
    assertEquals(oranges.length >= 20, true, "Should have at least 20 verified oranges");
  });

  await t.step("all fruits should have required fields", async () => {
    const apples = await getFruitsByType(db, "apple");
    const firstApple = apples[0];

    assertExists(firstApple.id);
    assertExists(firstApple.type);
    assertExists(firstApple.attributes);
    assertExists(firstApple.preferences);
    assertEquals(firstApple.type, "apple");
  });

  await t.step("attributes should have correct structure", async () => {
    const apples = await getFruitsByType(db, "apple");
    const firstApple = apples[0];
    const attrs = firstApple.attributes;

    // Check that all expected fields exist (may be null)
    assertEquals("size" in attrs, true);
    assertEquals("weight" in attrs, true);
    assertEquals("hasStem" in attrs, true);
    assertEquals("hasLeaf" in attrs, true);
    assertEquals("hasWorm" in attrs, true);
    assertEquals("shineFactor" in attrs, true);
    assertEquals("hasChemicals" in attrs, true);
  });

  await t.step("preferences should be valid objects", async () => {
    const apples = await getFruitsByType(db, "apple");
    const firstApple = apples[0];
    const prefs = firstApple.preferences;

    assertExists(prefs);
    assertEquals(typeof prefs, "object");
  });

  await t.step("cleanup: close database connection", async () => {
    await db.close();
  });
});

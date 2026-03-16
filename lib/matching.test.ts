import { describe, it, expect } from "vitest";
import { 
  scoreRange, 
  scoreBoolean, 
  scoreEnum, 
  matchFruit,
  WEIGHTS 
} from "./matching.ts";
import type { Fruit, FruitRecord } from "./types.ts";

describe("Matching Engine - Scoring Functions", () => {
  describe("scoreRange", () => {
    it("should return 1.0 when value is within range", () => {
      expect(scoreRange({ min: 10, max: 20 }, 15)).toBe(1.0);
    });

    it("should return 1.0 when value is exactly at range boundaries", () => {
      expect(scoreRange({ min: 10, max: 20 }, 10)).toBe(1.0);
      expect(scoreRange({ min: 10, max: 20 }, 20)).toBe(1.0);
    });

    it("should decay as value moves away from range", () => {
      const score = scoreRange({ min: 10, max: 20 }, 25);
      expect(score).toBeLessThan(1.0);
      expect(score).toBeGreaterThan(0.0);
    });

    it("should return 0.5 when value is null but preference exists", () => {
      expect(scoreRange({ min: 10, max: 20 }, null)).toBe(0.5);
    });

    it("should return 1.0 when no preference is defined", () => {
      expect(scoreRange(undefined, 15)).toBe(1.0);
    });
  });

  describe("scoreBoolean", () => {
    it("should return 1.0 when boolean matches preference", () => {
      expect(scoreBoolean(true, true)).toBe(1.0);
      expect(scoreBoolean(false, false)).toBe(1.0);
    });

    it("should return 0.0 when boolean does not match preference", () => {
      expect(scoreBoolean(true, false)).toBe(0.0);
      expect(scoreBoolean(false, true)).toBe(0.0);
    });

    it("should return 0.5 when value is null", () => {
      expect(scoreBoolean(true, null)).toBe(0.5);
    });
  });

  describe("scoreEnum", () => {
    it("should return 1.0 for exact shineFactor match", () => {
      expect(scoreEnum("shiny", "shiny")).toBe(1.0);
    });

    it("should return 0.5 for adjacent shineFactor match", () => {
      expect(scoreEnum("shiny", "extraShiny")).toBe(0.5);
      expect(scoreEnum("shiny", "neutral")).toBe(0.5);
    });

    it("should return 0.0 for non-adjacent shineFactor match", () => {
      expect(scoreEnum("dull", "shiny")).toBe(0.0);
    });
  });
});

describe("Matching Engine - matchFruit", () => {
  const sampleApple: Fruit = {
    type: "apple",
    attributes: {
      size: 15,
      weight: 150,
      shineFactor: "shiny",
      hasWorm: false,
      hasChemicals: false,
      hasStem: true,
      hasLeaf: false,
    },
    preferences: {
      size: { min: 10, max: 20 },
      weight: { min: 100, max: 200 },
      shineFactor: "shiny",
      hasWorm: false,
      hasChemicals: false,
    },
  };

  const perfectOrange: FruitRecord = {
    id: "orange_perfect",
    type: "orange",
    attributes: {
      size: 15,
      weight: 150,
      shineFactor: "shiny",
      hasWorm: false,
      hasChemicals: false,
      hasStem: true,
      hasLeaf: false,
    },
    preferences: {
      size: { min: 10, max: 20 },
      weight: { min: 100, max: 200 },
      shineFactor: "shiny",
      hasWorm: false,
      hasChemicals: false,
    },
  };

  it("should match an apple with a perfect orange with a mutual score of 1.0", () => {
    const results = matchFruit(sampleApple, [perfectOrange]);
    expect(results).toHaveLength(1);
    expect(results[0].mutualScore).toBe(1.0);
  });

  it("should respect topK parameter", () => {
    const results = matchFruit(sampleApple, [perfectOrange], 0);
    expect(results).toHaveLength(0);
  });
});

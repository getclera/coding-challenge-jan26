import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeFruitMatchesTask } from "./computeFruitMatchesTask.ts";

// Mocking external dependencies
vi.mock("./lib/surrealdb.ts", () => ({
  querySurreal: vi.fn(),
}));

interface TaskConfig {
  id: string;
  run: (payload: unknown) => Promise<unknown>;
}

vi.mock("@trigger.dev/sdk/v3", () => ({
  task: (config: TaskConfig) => config,
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { querySurreal } from "./lib/surrealdb.ts";

interface MockMatch {
    candidateId: string;
    mutualScore: number;
}

interface MockTaskResponse {
    fruitType: string | null;
    matches: MockMatch[];
}

interface MockTask {
    run: (payload: unknown) => Promise<MockTaskResponse>;
}

const task = computeFruitMatchesTask as unknown as MockTask;

describe("Trigger.dev Tasks - computeFruitMatchesTask", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return empty response if payload is missing", async () => {
    const result = await task.run(undefined);
    expect(result.matches).toHaveLength(0);
    expect(result.fruitType).toBeNull();
  });

  it("should call querySurreal and return matches", async () => {
    const payload = {
      fruitId: "apple:1",
      fruit: {
        id: "apple:1",
        type: "apple",
        attributes: {
          size: 10,
          weight: 100,
          shineFactor: "shiny",
          hasWorm: false,
          hasChemicals: false,
          hasStem: true,
          hasLeaf: false,
        },
        preferences: {
          hasWorm: false,
        },
      },
      topK: 5,
    };

    const mockCandidates = [
      {
        id: "orange:1",
        type: "orange",
        attributes: {
          size: 10,
          weight: 100,
          shineFactor: "shiny",
          hasWorm: false,
          hasChemicals: false,
          hasStem: true,
          hasLeaf: false,
        },
        preferences: {
          hasWorm: false,
        },
      },
    ];

    vi.mocked(querySurreal).mockResolvedValueOnce([{ result: mockCandidates, status: "OK", time: "1ms" }]);
    vi.mocked(querySurreal).mockResolvedValue([{ result: true, status: "OK", time: "1ms" }]); // For the RELATE queries

    const result = await task.run(payload);

    expect(querySurreal).toHaveBeenCalled();
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].candidateId).toBe("orange:1");
    // Mutual score of perfect match should be 1.0 (approximately)
    expect(result.matches[0].mutualScore).toBeGreaterThan(0.9);
  });

  it("should handle no candidates found", async () => {
    const payload = {
      fruitId: "apple:1",
      fruit: {
        type: "apple",
        attributes: { size: 10, weight: 100 },
        preferences: { hasWorm: false },
      },
    };

    vi.mocked(querySurreal).mockResolvedValueOnce([{ result: [], status: "OK", time: "1ms" }]);

    const result = await task.run(payload);

    expect(result.matches).toHaveLength(0);
  });
});

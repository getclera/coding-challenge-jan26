/**
 * API Client for Edge Functions
 *
 * Provides typed functions for interacting with the Supabase Edge Functions.
 */

import {Effect} from "effect";
import {ApiError, FetchError, fetchJson, fetchJsonWithRetry} from "./utils";

// =============================================================================
// Configuration
// =============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;

// =============================================================================
// Types
// =============================================================================

export type ShineFactor = "dull" | "neutral" | "shiny" | "extraShiny";

export interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: ShineFactor | null;
  hasChemicals: boolean | null;
  variety?: string;
  emoji?: string;
}

export interface NumberRange {
  min?: number;
  max?: number;
}

export interface FruitPreferences {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: ShineFactor | ShineFactor[];
  hasChemicals?: boolean;
}

export interface MatchResponse {
  candidateId: string;
  attributes: FruitAttributes;
  scoreToCandidate: number;
  scoreToSeeker: number;
  mutualScore: number;
  totalViolations: number;
}

export interface FruitResponse {
  id: string;
  type: "apple" | "orange";
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  rawCommunication: {
    attributesText: string;
    preferencesText: string;
  };
}

export interface IncomingFruitResponse {
  success: boolean;
  fruit: FruitResponse;
  matches: MatchResponse[];
  consultantResponse: string;
  responseTimeMs: number;
}

export interface SeedDatabaseResponse {
  success: boolean;
  message: string;
  counts?: {
    apples: number;
    oranges: number;
  };
}

export interface FruitMetrics {
  totalMatches: number;
  averageScore: number;
  scoreStdDev: number;
  averageResponseTimeMs: number;
  violationBuckets: [number, number, number, number];
  scoreDistribution: [number, number, number, number, number];
  maxScore: number;
}

export interface MetricsResponse {
  success: boolean;
  data: {
    counts: {
      apples: number;
      oranges: number;
      totalMatches: number;
    };
    appleMetrics: FruitMetrics | null;
    orangeMetrics: FruitMetrics | null;
  };
}

// =============================================================================
// API Functions
// =============================================================================

/**
 * Callbacks for streaming fruit response
 */
export interface StreamingCallbacks {
  onFruit: (data: { fruit: FruitResponse; matches: MatchResponse[] }) => void;
  onConsultantChunk: (chunk: string) => void;
  onDone: (responseTimeMs: number) => void;
  onError: (error: string) => void;
}

/**
 * Get a new incoming apple with matches (streaming via SSE)
 */
export async function getIncomingAppleStreaming(callbacks: StreamingCallbacks): Promise<void> {
  const response = await fetch(`${FUNCTIONS_URL}/get-incoming-apple`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  await processSSEStream(response, callbacks);
}

/**
 * Get a new incoming orange with matches (streaming via SSE)
 */
export async function getIncomingOrangeStreaming(callbacks: StreamingCallbacks): Promise<void> {
  const response = await fetch(`${FUNCTIONS_URL}/get-incoming-orange`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  await processSSEStream(response, callbacks);
}

/**
 * Process SSE stream from the backend
 */
async function processSSEStream(response: Response, callbacks: StreamingCallbacks): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("No response body");
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const {done, value} = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, {stream: true});

    // Process complete SSE events
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // Keep incomplete line in buffer

    let currentEvent = "";
    let currentData = "";

    for (const line of lines) {
      if (line.startsWith("event: ")) {
        currentEvent = line.slice(7);
      } else if (line.startsWith("data: ")) {
        currentData = line.slice(6);
      } else if (line === "" && currentEvent && currentData) {
        // End of event, process it
        try {
          const data = JSON.parse(currentData);

          switch (currentEvent) {
            case "fruit":
              callbacks.onFruit({
                fruit: data.fruit,
                matches: data.matches,
              });
              break;
            case "consultant_chunk":
              callbacks.onConsultantChunk(data.chunk);
              break;
            case "done":
              callbacks.onDone(data.responseTimeMs);
              break;
            case "error":
              callbacks.onError(data.error);
              break;
          }
        } catch (e) {
          console.error("Failed to parse SSE data:", e);
        }

        currentEvent = "";
        currentData = "";
      }
    }
  }
}

/**
 * Get a new incoming apple with matches (legacy non-streaming)
 */
export async function getIncomingApple(): Promise<IncomingFruitResponse> {
  const response = await fetch(`${FUNCTIONS_URL}/get-incoming-apple`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Get a new incoming orange with matches (legacy non-streaming)
 */
export async function getIncomingOrange(): Promise<IncomingFruitResponse> {
  const response = await fetch(`${FUNCTIONS_URL}/get-incoming-orange`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Seed the database with initial data
 */
export async function seedDatabase(): Promise<SeedDatabaseResponse> {
  const response = await fetch(`${FUNCTIONS_URL}/seed-database`, {
    method: "POST",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || error.message || `HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Clear the database
 */
export async function clearDatabase(): Promise<SeedDatabaseResponse> {
  const response = await fetch(`${FUNCTIONS_URL}/seed-database`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Get a new incoming fruit (apple or orange) with matches
 */
export async function getIncomingFruit(
    type: "apple" | "orange"
): Promise<IncomingFruitResponse> {
  if (type === "apple") {
    return getIncomingApple();
  }
  return getIncomingOrange();
}

/**
 * Get aggregated metrics from the database
 */
export async function getMetrics(): Promise<MetricsResponse> {
  const response = await fetch(`${FUNCTIONS_URL}/get-metrics`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({error: "Unknown error"}));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
}

// =============================================================================
// Effect-based API Functions (for advanced error handling)
// =============================================================================

/**
 * Get incoming apple using Effect
 */
export const getIncomingAppleEffect = (): Effect.Effect<
    IncomingFruitResponse,
    FetchError | ApiError
> =>
    fetchJsonWithRetry<IncomingFruitResponse>(
        `${FUNCTIONS_URL}/get-incoming-apple`,
        undefined,
        2
    );

/**
 * Get incoming orange using Effect
 */
export const getIncomingOrangeEffect = (): Effect.Effect<
    IncomingFruitResponse,
    FetchError | ApiError
> =>
    fetchJsonWithRetry<IncomingFruitResponse>(
        `${FUNCTIONS_URL}/get-incoming-orange`,
        undefined,
        2
    );

/**
 * Seed database using Effect
 */
export const seedDatabaseEffect = (): Effect.Effect<
    SeedDatabaseResponse,
    FetchError | ApiError
> =>
    fetchJson<SeedDatabaseResponse>(`${FUNCTIONS_URL}/seed-database`, {
      method: "POST",
    });

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Format a match score as a percentage
 */
export function formatScore(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

/**
 * Get a color class based on match score
 */
export function getScoreColor(score: number): string {
  if (score >= 0.8) {
    return "text-green-600 dark:text-green-400";
  }
  if (score >= 0.5) {
    return "text-yellow-600 dark:text-yellow-400";
  }
  return "text-red-600 dark:text-red-400";
}

/**
 * Get a background color class based on match score
 */
export function getScoreBgColor(score: number): string {
  if (score >= 0.8) {
    return "bg-green-100 dark:bg-green-900/30";
  }
  if (score >= 0.5) {
    return "bg-yellow-100 dark:bg-yellow-900/30";
  }
  return "bg-red-100 dark:bg-red-900/30";
}

/**
 * Format shine factor for display
 */
export function formatShineFactor(shine: ShineFactor | null): string {
  if (!shine) {
    return "Unknown";
  }
  const map: Record<ShineFactor, string> = {
    dull: "Dull",
    neutral: "Neutral",
    shiny: "Shiny",
    extraShiny: "Extra Shiny ✨",
  };
  return map[shine];
}

/**
 * Format boolean attribute for display
 */
export function formatBoolean(value: boolean | null, trueText: string, falseText: string): string {
  if (value === null) {
    return "Unknown";
  }
  return value ? trueText : falseText;
}

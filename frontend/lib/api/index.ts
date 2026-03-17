import type { Effect } from "effect";
import { getApiBaseUrl } from "../config";
import { fetchJsonWithRetry, fetchJsonWithTimeout } from "../utils";
import type {
  DashboardMetrics,
  ConversationListItem,
  ConversationThreadMessage,
  RunResult,
  EdgeFunctionResponse,
} from "./types";

function url(path: string): string {
  return `${getApiBaseUrl()}/functions/v1/${path}`;
}

/**
 * Fetches dashboard metrics (get-metrics). Use runEffectOr(effect, fallback) for fallback on error.
 */
export function getMetrics(
  options?: RequestInit,
  timeoutMs = 10_000
): Effect.Effect<
  DashboardMetrics,
  import("../utils").FetchError | import("../utils").ApiError
> {
  return fetchJsonWithTimeout<DashboardMetrics>(
    url("get-metrics"),
    { ...options, cache: "no-store" },
    timeoutMs
  );
}

/**
 * Lists conversations (get-conversations).
 */
export function getConversations(): Effect.Effect<
  ConversationListItem[],
  import("../utils").FetchError | import("../utils").ApiError
> {
  return fetchJsonWithRetry<ConversationListItem[]>(url("get-conversations"));
}

/**
 * Fetches messages for a conversation (get-conversation-thread).
 */
export function getConversationThread(
  conversationId: string
): Effect.Effect<
  ConversationThreadMessage[],
  import("../utils").FetchError | import("../utils").ApiError
> {
  return fetchJsonWithRetry<ConversationThreadMessage[]>(
    `${url("get-conversation-thread")}?conversationId=${encodeURIComponent(conversationId)}`
  );
}

/**
 * Starts a matchmaking run (get-incoming-apple or get-incoming-orange). Returns runId and fruit data.
 */
export function startMatchmakingRun(
  fruitType: "apple" | "orange",
  options?: RequestInit,
  timeoutMs = 10_000
): Effect.Effect<
  EdgeFunctionResponse,
  import("../utils").FetchError | import("../utils").ApiError
> {
  const endpoint =
    fruitType === "apple" ? "get-incoming-apple" : "get-incoming-orange";
  return fetchJsonWithTimeout<EdgeFunctionResponse>(
    url(endpoint),
    { method: "POST", ...options },
    timeoutMs
  );
}

/**
 * Polls matchmaking result (get-matchmaking-result). Pass AbortSignal for cancellation.
 */
export function getMatchmakingResult(
  runId: string,
  options?: RequestInit,
  timeoutMs = 5000
): Effect.Effect<
  RunResult,
  import("../utils").FetchError | import("../utils").ApiError
> {
  return fetchJsonWithTimeout<RunResult>(
    `${url("get-matchmaking-result")}?runId=${encodeURIComponent(runId)}`,
    options,
    timeoutMs
  );
}

export type {
  DashboardMetrics,
  ScoreDistribution,
  TopPair,
  ConversationListItem,
  ConversationThreadMessage,
  RunResult,
  EdgeFunctionResponse,
} from "./types";

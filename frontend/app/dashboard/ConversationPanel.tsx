"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Effect, pipe, Duration, Exit, Cause, Option } from "effect";
import { useMatchmakingStore } from "../../lib/store";
import { fetchJson, FetchError } from "../../lib/utils";
import type { FruitAttributes, FruitPreferences } from "@shared/generateFruit";
import type {
  MatchInfo,
  MatchNotification,
  ConversationResponse,
  FruitCommunication,
} from "../../lib/types";
import {
  formatPreference,
  formatAttribute,
  checkMatch,
  STATUS_STYLES,
  STATUS_LABELS,
  ATTRIBUTE_LABELS,
} from "../../lib/formatting";
import { SCORE_THRESHOLDS, API_CONFIG } from "../../lib/constants";

function MatchDetail({
  match,
  preferences,
  searcherType,
}: {
  match: MatchInfo;
  preferences: FruitPreferences;
  searcherType: "apple" | "orange";
}) {
  const otherType = searcherType === "apple" ? "orange" : "apple";
  const attrs = match.attributes;

  return (
    <div className="mt-3 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="mb-3 flex items-center justify-between">
        <h5 className="text-sm font-medium">
          {otherType === "apple" ? "🍎" : "🍊"} {match.id}
        </h5>
        <span className="text-xs text-muted">
          Confidence: {match.confidence}%
        </span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-200 dark:border-zinc-700">
            <th className="py-2 text-left font-medium text-muted">Attribute</th>
            <th className="py-2 text-left font-medium text-muted">
              Your Preference
            </th>
            <th className="py-2 text-left font-medium text-muted">
              Their Value
            </th>
            <th className="py-2 text-right font-medium text-muted">Result</th>
          </tr>
        </thead>
        <tbody>
          {Object.keys(ATTRIBUTE_LABELS).map((key) => {
            const prefValue = preferences[key as keyof FruitPreferences];
            const attrValue = attrs[key as keyof FruitAttributes];
            const status = checkMatch(key, attrValue, prefValue);

            return (
              <tr
                key={key}
                className="border-b border-zinc-100 dark:border-zinc-800"
              >
                <td className="py-2 font-medium">{ATTRIBUTE_LABELS[key]}</td>
                <td className="py-2 text-muted">
                  {prefValue !== undefined
                    ? formatPreference(key, prefValue)
                    : "—"}
                </td>
                <td className="py-2">{formatAttribute(attrValue)}</td>
                <td className="py-2 text-right">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
                  >
                    {STATUS_LABELS[status]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

const SUPABASE_FUNCTIONS_URL =
  process.env.NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL;

/** Raw response shape from the edge functions */
interface EdgeFunctionResponse {
  message: string;
  apple?: {
    id: string;
    attributes: FruitAttributes;
    preferences: FruitPreferences;
    communication: FruitCommunication;
  };
  orange?: {
    id: string;
    attributes: FruitAttributes;
    preferences: FruitPreferences;
    communication: FruitCommunication;
  };
  matching?: {
    totalCandidates: number;
    llmSummary: string;
    matchNotifications: MatchNotification[];
    topMatches: MatchInfo[];
  };
}

export function ConversationPanel() {
  const router = useRouter();
  const matchConfig = useMatchmakingStore((s) => s.matchConfig);
  const [conversation, setConversation] =
    useState<ConversationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"searcher" | "notifications">("searcher");

  const startNewConversation = async () => {
    setIsLoading(true);
    setError(null);
    setSelectedMatchId(null);
    setActiveTab("searcher");

    if (!SUPABASE_FUNCTIONS_URL) {
      setError("Missing NEXT_PUBLIC_SUPABASE_FUNCTIONS_URL environment variable. Check your .env.local file.");
      setIsLoading(false);
      return;
    }

    const fruitType: "apple" | "orange" =
      Math.random() > 0.5 ? "apple" : "orange";
    const endpoint = `${SUPABASE_FUNCTIONS_URL}/get-incoming-${fruitType}`;

    const program = pipe(
      fetchJson<EdgeFunctionResponse>(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: matchConfig }),
      }),
      Effect.timeoutFail({
        duration: Duration.seconds(API_CONFIG.CONVERSATION_TIMEOUT_SECONDS),
        onTimeout: () =>
          new FetchError(endpoint, `Request timed out after ${API_CONFIG.CONVERSATION_TIMEOUT_SECONDS}s`),
      }),
      Effect.map((data): ConversationResponse => {
        const fruitData = data[fruitType]!;
        return {
          type: fruitType,
          id: fruitData.id,
          attributes: fruitData.attributes,
          preferences: fruitData.preferences,
          communication: fruitData.communication,
          matching: data.matching
            ? {
                totalCandidates: data.matching.totalCandidates,
                llmSummary: data.matching.llmSummary,
                matchNotifications: data.matching.matchNotifications ?? [],
                topMatches: data.matching.topMatches,
              }
            : undefined,
        };
      }),
    );

    // Run the effect and handle both success and error channels
    const exit = await Effect.runPromiseExit(program);

    Exit.match(exit, {
      onSuccess: (conv) => {
        setConversation(conv);
        router.refresh();
      },
      onFailure: (cause) => {
        const failure = Cause.failureOption(cause);
        if (Option.isSome(failure)) {
          const err = failure.value;
          if (err._tag === "FetchError") {
            setError(`Network error: ${err.message}`);
          } else {
            setError(`Server error (${err.status}): ${err.message}`);
          }
        } else {
          setError("Something went wrong");
        }
      },
    });

    setIsLoading(false);
  };

  const selectedMatch = conversation?.matching?.topMatches.find(
    (m) => m.id === selectedMatchId
  );

  return (
    <div className="space-y-4">
      {/* Action Button */}
      <div className="flex justify-end">
        <button
          onClick={startNewConversation}
          disabled={isLoading}
          className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? "Generating..." : "New Conversation"}
        </button>
      </div>

      {/* Conversation Display */}
      <div className="card min-h-[400px]">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-400">
            {error}
          </div>
        )}

        {!conversation && !isLoading && (
          <div className="flex h-full min-h-[350px] items-center justify-center text-muted">
            <div className="text-center">
              <p className="text-4xl">🍐</p>
              <p className="mt-4 text-lg font-medium">
                Start a New Conversation
              </p>
              <p className="mt-2 max-w-md text-sm">
                Click the button above to generate a new fruit and see them
                introduce themselves!
              </p>
            </div>
          </div>
        )}

        {isLoading && (
          <div className="flex h-full min-h-[350px] items-center justify-center">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent motion-reduce:animate-[spin_1.5s_linear_infinite]" />
              <p className="mt-4 text-muted">Generating a new fruit...</p>
            </div>
          </div>
        )}

        {conversation && !isLoading && (
          <div className="space-y-4">
            {/* Fruit Header */}
            <div className="flex items-center gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-700">
              <span className="text-4xl">
                {conversation.type === "apple" ? "🍎" : "🍊"}
              </span>
              <div>
                <h3 className="font-semibold capitalize">
                  New {conversation.type} Arrived!
                </h3>
                <p className="text-xs text-muted font-mono">
                  {conversation.id}
                </p>
              </div>
            </div>

            {/* Tab Bar */}
            <div className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
              <button
                onClick={() => setActiveTab("searcher")}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "searcher"
                    ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                    : "text-muted hover:text-zinc-700 dark:hover:text-zinc-300"
                }`}
              >
                {conversation.type === "apple" ? "🍎" : "🍊"} Searcher View
              </button>
              <button
                onClick={() => setActiveTab("notifications")}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "notifications"
                    ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                    : "text-muted hover:text-zinc-700 dark:hover:text-zinc-300"
                }`}
              >
                {conversation.type === "apple" ? "🍊" : "🍎"} Match Notifications
                {conversation.matching?.matchNotifications?.length
                  ? ` (${conversation.matching.matchNotifications.length})`
                  : ""}
              </button>
            </div>

            {/* Tab Content: Searcher View */}
            {activeTab === "searcher" && (
              <div className="space-y-4">

                {/* Fruit: Self Introduction (right-aligned) */}
                <div className="flex justify-end">
                  <div className="max-w-[80%]">
                    <p className="mb-1 text-right text-xs text-muted">
                      {conversation.type === "apple" ? "🍎" : "🍊"} About me
                    </p>
                    <div className={`rounded-2xl rounded-tr-sm px-4 py-3 ${
                      conversation.type === "apple"
                        ? "bg-red-50 dark:bg-red-950/20"
                        : "bg-orange-50 dark:bg-orange-950/20"
                    }`}>
                      <p className="text-sm leading-relaxed">
                        {conversation.communication.attributes}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Fruit: Preferences (right-aligned) */}
                <div className="flex justify-end">
                  <div className="max-w-[80%]">
                    <p className="mb-1 text-right text-xs text-muted">
                      {conversation.type === "apple" ? "🍎" : "🍊"} What I&apos;m looking for
                    </p>
                    <div className={`rounded-2xl rounded-tr-sm px-4 py-3 ${
                      conversation.type === "apple"
                        ? "bg-red-50 dark:bg-red-950/20"
                        : "bg-orange-50 dark:bg-orange-950/20"
                    }`}>
                      <p className="text-sm leading-relaxed">
                        {conversation.communication.preferences}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Matchmaker: LLM Summary (left-aligned) */}
                {conversation.matching?.llmSummary && (
                  <div className="flex justify-start">
                    <div className="max-w-[80%]">
                      <p className="mb-1 text-xs text-muted">
                        🤖 Matchmaker
                      </p>
                      <div className="rounded-2xl rounded-tl-sm bg-gradient-to-br from-purple-50 to-indigo-50 px-4 py-3 dark:from-purple-950/20 dark:to-indigo-950/20 border border-purple-100 dark:border-purple-900/30">
                        <p className="text-sm leading-relaxed whitespace-pre-line">
                          {conversation.matching.llmSummary}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Matchmaker: Top Matches (left-aligned) */}
                {conversation.matching && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] w-full">
                      <p className="mb-1 text-xs text-muted">
                        🤖 Match Results ({conversation.matching.totalCandidates}{" "}
                        candidates evaluated)
                      </p>
                      <div className="rounded-2xl rounded-tl-sm bg-zinc-50 px-4 py-3 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
                        {conversation.matching.topMatches.length === 0 && (
                          <p className="text-sm text-muted">
                            No matches found above the {matchConfig.minScore}% score threshold
                            {matchConfig.minConfidence > 0 && ` / ${matchConfig.minConfidence}% confidence`}.
                          </p>
                        )}

                        <div className="grid gap-2">
                          {conversation.matching.topMatches.map((match) => (
                            <div key={match.id}>
                              <button
                                onClick={() =>
                                  setSelectedMatchId(
                                    selectedMatchId === match.id ? null : match.id
                                  )
                                }
                                className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                                  selectedMatchId === match.id
                                    ? "border-blue-400 bg-blue-50 dark:border-blue-600 dark:bg-blue-950/20"
                                    : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:hover:border-zinc-500 dark:hover:bg-zinc-700/50"
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span>
                                    {conversation.type === "apple" ? "🍊" : "🍎"}
                                  </span>
                                  <span className="text-xs font-mono text-muted">
                                    {match.id}
                                  </span>
                                </div>
                                <div className="flex items-center gap-4">
                                  <div className="text-right">
                                    <p className="text-sm font-semibold">
                                      {match.mutualScore}%
                                    </p>
                                    <p className="text-xs text-muted">mutual</p>
                                  </div>
                                  <div className="h-2 w-16 rounded-full bg-zinc-200 dark:bg-zinc-700">
                                    <div
                                      className={`h-full rounded-full ${
                                        match.mutualScore >= SCORE_THRESHOLDS.HIGH
                                          ? "bg-green-500"
                                          : match.mutualScore >= SCORE_THRESHOLDS.MEDIUM
                                            ? "bg-yellow-500"
                                            : "bg-red-500"
                                      }`}
                                      style={{ width: `${match.mutualScore}%` }}
                                    />
                                  </div>
                                  <span className="text-xs text-muted">
                                    {selectedMatchId === match.id ? "▲" : "▼"}
                                  </span>
                                </div>
                              </button>

                              {/* Expanded detail view */}
                              {selectedMatchId === match.id && selectedMatch && (
                                <MatchDetail
                                  match={selectedMatch}
                                  preferences={conversation.preferences}
                                  searcherType={conversation.type}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            )}

            {/* Tab Content: Match Notifications */}
            {activeTab === "notifications" && (
              <div className="space-y-4">
                <p className="text-xs text-muted">
                  These are the notifications each matched {conversation.type === "apple" ? "orange" : "apple"} would receive, informing them of the new match.
                </p>

                {(!conversation.matching?.matchNotifications?.length) ? (
                  <div className="flex min-h-[200px] items-center justify-center text-muted">
                    <div className="text-center">
                      <p className="text-2xl">📭</p>
                      <p className="mt-2 text-sm">No notifications to display.</p>
                      <p className="mt-1 text-xs">No matches were found, so no fruits were notified.</p>
                    </div>
                  </div>
                ) : (
                  conversation.matching.matchNotifications.map((notification) => {
                    const matchInfo = conversation.matching?.topMatches.find(
                      (m) => m.id === notification.fruitId
                    );
                    return (
                      <div key={notification.fruitId} className="flex justify-start">
                        <div className="max-w-[85%] w-full">
                          <div className="mb-1 flex items-center gap-2">
                            <span className="text-xs">
                              {conversation.type === "apple" ? "🍊" : "🍎"}
                            </span>
                            <span className="text-xs font-mono text-muted">
                              {notification.fruitId}
                            </span>
                            {matchInfo && (
                              <span className="text-xs text-muted">
                                · {matchInfo.mutualScore}% mutual
                              </span>
                            )}
                          </div>
                          <div className={`rounded-2xl rounded-tl-sm px-4 py-3 border ${
                            conversation.type === "apple"
                              ? "bg-orange-50 border-orange-200 dark:bg-orange-950/20 dark:border-orange-900/30"
                              : "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900/30"
                          }`}>
                            <p className="text-sm leading-relaxed whitespace-pre-line">
                              {notification.message}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

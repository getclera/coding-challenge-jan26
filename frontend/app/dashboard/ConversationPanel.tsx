"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  useMatchmakingStore,
  type ConversationMessage,
  type MatchScore,
} from "../../lib/store";
import { generateId, cn } from "../../lib/utils";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321";

interface EdgeFunctionResponse {
  status: string;
  runId: string;
  fruit: {
    type: "apple" | "orange";
    attributes: Record<string, unknown>;
    preferences: Record<string, unknown>;
  };
  communication: {
    attributes: string;
    preferences: string;
  };
}

interface RunResult {
  id: string;
  status: string;
  output: {
    fruitId: string;
    fruitType: string;
    communication: { attributes: string; preferences: string };
    matches: Array<{
      candidateId: string;
      appleToOrangeScore: number;
      orangeToAppleScore: number;
      mutualScore: number;
    }>;
    llmResponse: string;
  } | null;
  finishedAt: string | null;
}

const TERMINAL_STATUSES = [
  "COMPLETED",
  "CANCELED",
  "FAILED",
  "CRASHED",
  "SYSTEM_FAILURE",
];

export function ConversationPanel() {
  const {
    conversations,
    activeConversationId,
    isLoading,
    addConversation,
    updateConversation,
    addMessageToConversation,
    addMatch,
    setActiveConversation,
    setLoading,
    reset: resetStore,
  } = useMatchmakingStore();

  const [polling, setPolling] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length]);

  const startPolling = useCallback(
    (runId: string) => {
      setPolling(runId);

      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(
            `${SUPABASE_URL}/functions/v1/get-matchmaking-result?runId=${runId}`
          );
          if (!res.ok) return;

          const data: RunResult = await res.json();

          if (TERMINAL_STATUSES.includes(data.status)) {
            if (pollRef.current) clearInterval(pollRef.current);
            setPolling(null);

            if (data.status === "COMPLETED" && data.output) {
              const { output } = data;

              addMessageToConversation(runId, {
                id: generateId(),
                role: "matchmaker",
                content: output.llmResponse,
                isMatches: true,
                topMatches: output.matches,
                timestamp: Date.now(),
              });

              for (const m of output.matches) {
                const isApple = output.fruitType === "apple";
                addMatch({
                  id: `${output.fruitId}-${m.candidateId}`,
                  appleId: isApple ? output.fruitId : m.candidateId,
                  orangeId: isApple ? m.candidateId : output.fruitId,
                  appleToOrangeScore: m.appleToOrangeScore,
                  orangeToAppleScore: m.orangeToAppleScore,
                  mutualScore: m.mutualScore,
                  llmResponse: output.llmResponse,
                  createdAt: new Date().toISOString(),
                });
              }

              updateConversation(runId, { status: "completed" });
            } else {
              addMessageToConversation(runId, {
                id: generateId(),
                role: "system",
                content: `Matchmaking failed (${data.status}). Please try again.`,
                timestamp: Date.now(),
              });
              updateConversation(runId, { status: "error" });
            }

            setLoading(false);
          }
        } catch {
          // Silently retry on next interval
        }
      }, 2500);
    },
    [addMessageToConversation, addMatch, updateConversation, setLoading]
  );

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const handleNewConversation = async (fruitType: "apple" | "orange") => {
    setLoading(true);

    try {
      const endpoint =
        fruitType === "apple" ? "get-incoming-apple" : "get-incoming-orange";

      const res = await fetch(`${SUPABASE_URL}/functions/v1/${endpoint}`, {
        method: "POST",
      });

      if (!res.ok) throw new Error(`Edge function failed: ${res.status}`);

      const data: EdgeFunctionResponse = await res.json();
      const runId = data.runId;

      addConversation({
        id: runId,
        type: fruitType,
        fruitData: data.fruit,
        messages: [
          {
            id: generateId(),
            role: "fruit",
            content: `${data.communication.attributes}\n\n${data.communication.preferences}`,
            timestamp: Date.now(),
          },
          {
            id: generateId(),
            role: "system",
            content: "Finding the best matches...",
            timestamp: Date.now(),
          },
        ],
        status: "active",
        createdAt: Date.now(),
      });

      setActiveConversation(runId);
      startPolling(runId);
    } catch (error) {
      setLoading(false);
      console.error("Failed to start conversation:", error);
    }
  };

  return (
    <div className="flex gap-0 rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden bg-zinc-50 dark:bg-zinc-900/50 min-h-[480px] max-h-[640px]">
      {/* Left: scrollable conversation list (inbox) */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-700">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
            Conversations
          </h3>
          <div className="flex gap-2">
            <button
              onClick={() => handleNewConversation("apple")}
              disabled={isLoading}
              className="flex-1 btn-primary flex items-center justify-center gap-1.5 text-xs py-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              🍎 New Apple
            </button>
            <button
              onClick={() => handleNewConversation("orange")}
              disabled={isLoading}
              className="flex-1 btn-primary flex items-center justify-center gap-1.5 text-xs py-2 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: "var(--color-orange)" }}
            >
              🍊 New Orange
            </button>
          </div>
          {conversations.length > 0 && (
            <button
              type="button"
              onClick={() => resetStore()}
              className="mt-2 w-full text-xs text-muted hover:text-foreground underline cursor-pointer"
            >
              Clear all (reset UI)
            </button>
          )}
        </div>
        <nav className="flex-1 overflow-y-auto min-h-0">
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted">
              No conversations yet
            </div>
          ) : (
            <ul className="p-2 space-y-0.5">
              {conversations.map((conv) => (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => setActiveConversation(conv.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer",
                      conv.id === activeConversationId
                        ? "bg-zinc-100 dark:bg-zinc-800 ring-1 ring-zinc-300 dark:ring-zinc-600"
                        : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    )}
                  >
                    <span className="text-xl flex-shrink-0" aria-hidden>
                      {conv.type === "apple" ? "🍎" : "🍊"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {conv.type === "apple" ? "Apple" : "Orange"} match
                      </p>
                      <p className="text-xs text-muted truncate">
                        {conv.status === "active"
                          ? "Finding matches..."
                          : conv.status === "completed"
                            ? "Completed"
                            : "Failed"}
                        {" · "}
                        {formatConversationTime(conv.createdAt)}
                      </p>
                    </div>
                    <span className="flex-shrink-0 text-sm" aria-hidden>
                      {conv.status === "active" ? (
                        <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                      ) : conv.status === "completed" ? (
                        <span className="text-emerald-500" title="Completed">✓</span>
                      ) : (
                        <span className="text-red-500" title="Failed">✗</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </aside>

      {/* Right: active conversation thread */}
      <div className="flex-1 min-w-0 flex flex-col bg-zinc-50/50 dark:bg-zinc-900/30">
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {activeConversation ? (
            <div className="space-y-4">
              {activeConversation.messages.map((msg) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  fruitType={activeConversation.type}
                />
              ))}
              {activeConversation.status === "active" && polling && (
                <div className="flex items-center gap-2 text-sm text-muted animate-pulse-subtle pl-11">
                  <span className="inline-block h-2 w-2 rounded-full bg-pear" />
                  Searching for matches...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          ) : (
            <div className="flex h-full min-h-[380px] items-center justify-center text-muted">
              <div className="text-center">
                <p className="text-4xl mb-3">🍐</p>
                <p className="text-lg font-medium">Start a Conversation</p>
                <p className="mt-1 text-sm max-w-sm">
                  Click &ldquo;New Apple&rdquo; or &ldquo;New Orange&rdquo; in the
                  sidebar to generate a fruit and find its perfect match.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatConversationTime(createdAt: number): string {
  const diff = Date.now() - createdAt;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(createdAt).toLocaleDateString();
}

function ChatBubble({
  message,
  fruitType,
}: {
  message: ConversationMessage;
  fruitType: "apple" | "orange";
}) {
  const isRight = message.role === "fruit";
  const avatar =
    message.role === "fruit"
      ? fruitType === "apple"
        ? "🍎"
        : "🍊"
      : message.role === "matchmaker"
        ? "🍐"
        : "⚙️";

  return (
    <div
      className={cn(
        "flex gap-3 animate-fade-in",
        isRight ? "flex-row-reverse" : "flex-row"
      )}
    >
      <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-lg bg-zinc-100 dark:bg-zinc-800">
        {avatar}
      </div>
      <div
        className={cn(
          "max-w-[80%] rounded-xl px-4 py-3 text-sm leading-relaxed",
          isRight
            ? fruitType === "apple"
              ? "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800"
              : "bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800"
            : message.role === "matchmaker"
              ? "bg-lime-50 dark:bg-lime-950/30 border border-lime-200 dark:border-lime-800"
              : "bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>

        {message.isMatches && message.topMatches && (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Top Matches
            </p>
            {message.topMatches.map((m, i) => (
              <MatchCard key={m.candidateId} match={m} rank={i + 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MatchCard({ match, rank }: { match: MatchScore; rank: number }) {
  const pct = Math.round(match.mutualScore * 100);
  const barColor =
    pct >= 85
      ? "bg-emerald-500"
      : pct >= 70
        ? "bg-lime-500"
        : pct >= 50
          ? "bg-amber-500"
          : "bg-red-500";

  return (
    <div className="rounded-lg bg-white/60 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-700 p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium">
          #{rank} &middot;{" "}
          <span className="font-mono">{match.candidateId.slice(0, 20)}</span>
        </span>
        <span
          className={cn(
            "text-xs font-bold",
            pct >= 85
              ? "text-emerald-600 dark:text-emerald-400"
              : pct >= 70
                ? "text-lime-600 dark:text-lime-400"
                : "text-amber-600 dark:text-amber-400"
          )}
        >
          {pct}%
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-muted">
        <span>A→O {Math.round(match.appleToOrangeScore * 100)}%</span>
        <span>O→A {Math.round(match.orangeToAppleScore * 100)}%</span>
      </div>
    </div>
  );
}

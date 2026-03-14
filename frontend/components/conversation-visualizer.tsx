"use client";

import { useState, useEffect } from "react";
import type { EdgeFunctionResponse } from "@/lib/api";
import { MatchCard } from "./match-card";

interface Message {
  id: string;
  role: "system";
  content: string;
  timestamp: Date;
  loading?: boolean;
}

interface ConversationVisualizerProps {
  response: EdgeFunctionResponse | null;
  type: "apple" | "orange";
  isGenerating?: boolean;
}

export function ConversationVisualizer({
  response,
  type,
  isGenerating = false,
}: ConversationVisualizerProps) {
  const [timeline, setTimeline] = useState<Message[]>([]);

  const oppositeType = type === "apple" ? "orange" : "apple";

  // Progressive loading effect - only process steps
  useEffect(() => {
    if (isGenerating && timeline.length === 0) {
      // Step 1: Show entry immediately
      setTimeline([
        {
          id: "enter",
          role: "system",
          content: `🎉 A new ${type} has entered the matchmaking system!`,
          timestamp: new Date(),
        },
      ]);

      // Step 2: Show search loading after 300ms
      setTimeout(() => {
        setTimeline((prev) => [
          ...prev,
          {
            id: "search-loading",
            role: "system",
            content: `🔍 Searching for compatible ${oppositeType}s...`,
            timestamp: new Date(),
            loading: true,
          },
        ]);
      }, 300);
    }
  }, [isGenerating, type, oppositeType, timeline.length]);

  // Update timeline when response arrives
  useEffect(() => {
    if (response && response.success && !isGenerating) {
      const fruit = type === "apple" ? response.apple : response.orange;
      const newTimeline: Message[] = [];

      // 1. Fruit enters system
      newTimeline.push({
        id: "enter",
        role: "system",
        content: `🎉 ${fruit?.name || "A new " + type} has entered the matchmaking system!`,
        timestamp: new Date(),
      });

      // 2. System searches
      newTimeline.push({
        id: "search",
        role: "system",
        content: `🔍 Searching through ${response.totalCandidates} ${oppositeType}s...`,
        timestamp: new Date(),
      });

      // 3. Found matches
      const totalMatches = response.allMatches?.length || 0;
      const stats = response.statistics || {};
      const statsText = Object.entries(stats).map(([action, count]) =>
        `${count} ${action.replace(/_/g, ' ')}`
      ).join(', ');

      newTimeline.push({
        id: "found",
        role: "system",
        content: `✨ Found ${totalMatches} displayable ${totalMatches === 1 ? 'match' : 'matches'}` +
                 (statsText ? ` (${statsText})` : ''),
        timestamp: new Date(),
      });

      setTimeline(newTimeline);
    }
  }, [response, isGenerating, type, oppositeType]);

  // Reset timeline when starting new generation
  useEffect(() => {
    if (isGenerating) {
      setTimeline([]);
    }
  }, [isGenerating]);

  // Show empty state only if not generating and no response
  if (!isGenerating && (!response || !response.success) && timeline.length === 0) {
    return (
      <div className="card min-h-[500px]">
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <p className="text-4xl">🎯</p>
            <p className="mt-4 text-lg font-medium">
              Start a New Conversation
            </p>
            <p className="mt-2 text-sm text-muted">
              Click "New Apple" or "New Orange" to begin matchmaking
            </p>
          </div>
        </div>
      </div>
    );
  }

  const fruit = response && type === "apple" ? response.apple : response?.orange;

  // Sort all matches by combined score (descending) then by completeness
  const sortedMatches = response?.allMatches
    ? [...response.allMatches].sort((a, b) => {
        const scoreDiff = b.score.combined.score - a.score.combined.score;
        if (scoreDiff !== 0) return scoreDiff;
        return b.score.combined.completeness - a.score.combined.completeness;
      })
    : [];

  return (
    <div className="space-y-6">
      {/* Conversation Flow Card - Visually Distinct */}
      <div className="rounded-xl border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-6 shadow-sm dark:border-blue-900 dark:from-blue-950 dark:to-indigo-950">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <span>📋</span>
          <span>Matchmaking Process</span>
        </h3>
        <div className="space-y-3">
          {timeline.map((message, index) => (
            <div
              key={message.id}
              className="flex gap-3 animate-in fade-in slide-in-from-left-4"
              style={{ animationDelay: `${index * 150}ms`, animationFillMode: "backwards" }}
            >
              <div className="flex-shrink-0 mt-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white dark:bg-blue-500">
                  <span className="text-sm">⚙️</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="rounded-lg bg-white/60 px-4 py-2 dark:bg-zinc-900/40">
                  {message.loading ? (
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600 dark:border-blue-700 dark:border-t-blue-400" />
                      <p className="text-sm italic text-muted">
                        {message.content}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm font-medium">{message.content}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* All Matches Section - Sorted by Score */}
      {!isGenerating && sortedMatches.length > 0 && fruit && response && (
        <div className="animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: "200ms" }}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-xl font-semibold">
              Matches ({sortedMatches.length})
            </h3>
            <a
              href="/dashboard/inspect"
              className="btn-secondary flex items-center gap-2 text-sm"
            >
              <span>🔍</span>
              <span>View All in Inspect</span>
            </a>
          </div>
          <div className="space-y-4">
            {sortedMatches.map((match, index) => {
              return (
                <div key={index}>
                  {index === 0 && (
                    <div className="mb-2 text-xs font-medium text-green-600 dark:text-green-400">
                      🏆 Best Match
                    </div>
                  )}
                  <MatchCard
                    appleId={type === "apple" ? fruit.id : match.appleId || ""}
                    appleName={type === "apple" ? fruit.name : match.appleName}
                    orangeId={type === "orange" ? fruit.id : match.orangeId || ""}
                    orangeName={type === "orange" ? fruit.name : match.orangeName}
                    score={match.score}
                    decision={index === 0 ? (response.topMatch?.decision ?? null) : (match.decision ?? null)}
                    announcement={index === 0 ? (response.topMatch?.announcement ?? null) : (match.announcement ?? null)}
                    introduction={fruit.communication}
                    rank={index + 1}
                    reverse={type === "orange"}  // Show Orange → Apple when generating orange
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useCallback, useRef } from "react";
import {
  useStore,
  type FruitPreview,
  type Message,
  type ConversationData,
  type View,
} from "@/lib/store";
import {
  fetchFruits,
  fetchConversation,
  startNewConversation,
} from "@/lib/api";
import { cn, formatRelativeTime } from "@/lib/utils";
import AnalyticsView from "@/components/AnalyticsView";

function fruitLabel(id: string): string {
  const colonIdx = id.indexOf(":");
  if (colonIdx === -1) return id;
  const type = id.slice(0, colonIdx);
  const rawId = id.slice(colonIdx + 1);
  const label = type === "apple" ? "Apple" : "Orange";
  const shortId =
    rawId.length > 8 ? rawId.slice(0, 6) + "\u2026" : rawId;
  return `${label} #${shortId}`;
}

function fruitEmoji(id: string): string {
  return id.startsWith("apple") ? "\uD83C\uDF4E" : "\uD83C\uDF4A";
}

export default function DashboardPage() {
  const {
    fruits,
    selectedFruitId,
    conversation,
    fruitType,
    view,
    isStreaming,
    streamingContent,
    error,
    setFruits,
    selectFruit,
    setConversation,
    setFruitType,
    setView,
    setStreaming,
    appendToken,
    resetStream,
    setError,
    addFruit,
  } = useStore();

  const abortRef = useRef<(() => void) | null>(null);

  const loadFruits = useCallback(
    async (type: string) => {
      try {
        const data = (await fetchFruits(type)) as FruitPreview[];
        setFruits(data);
      } catch {
        setError("Failed to load fruits");
      }
    },
    [setFruits, setError]
  );

  useEffect(() => {
    loadFruits(fruitType);
  }, [fruitType, loadFruits]);

  const handleSelectFruit = useCallback(
    async (id: string) => {
      selectFruit(id);
      try {
        const data = (await fetchConversation(id)) as ConversationData;
        setConversation(data);
      } catch {
        setError("Failed to load conversation");
      }
    },
    [selectFruit, setConversation, setError]
  );

  const handleNewConversation = useCallback(() => {
    if (isStreaming) return;

    setStreaming(true);
    resetStream();
    setError(null);

    let seekerId = "";

    const abort = startNewConversation(fruitType, {
      onFruitCreated: (data) => {
        const preview: FruitPreview = {
          id: "__pending__",
          attributes: data.fruit.attributes,
          communication: data.communication,
          createdAt: new Date().toISOString(),
          lastMessage: undefined,
          messageCount: 1,
          matchCount: 0,
        };
        addFruit(preview);
        selectFruit("__pending__");

        const userMsg: Message = {
          role: "user",
          content: `${data.communication.attributes}\n\n${data.communication.preferences}`,
          timestamp: new Date().toISOString(),
        };
        setConversation({
          id: "__pending__",
          attributes: data.fruit.attributes,
          communication: data.communication,
          messages: [userMsg],
          createdAt: new Date().toISOString(),
        });
      },

      onMatchesFound: (data) => {
        seekerId = data.seekerId;
      },

      onLlmToken: (data) => {
        appendToken(data.token);
      },

      onDone: async (data) => {
        seekerId = seekerId || data.seekerId;
        setStreaming(false);

        try {
          const conv = (await fetchConversation(seekerId)) as ConversationData;
          setConversation(conv);
          selectFruit(seekerId);
          const freshFruits = (await fetchFruits(fruitType)) as FruitPreview[];
          setFruits(freshFruits);
        } catch {
          setError("Failed to refresh after conversation");
        }
        resetStream();
      },

      onError: (data) => {
        setStreaming(false);
        setError(data.message);
        resetStream();
      },
    });

    abortRef.current = abort;
  }, [
    isStreaming,
    fruitType,
    setStreaming,
    resetStream,
    setError,
    addFruit,
    selectFruit,
    setConversation,
    appendToken,
    setFruits,
  ]);

  useEffect(() => {
    return () => abortRef.current?.();
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <Header
        fruitType={fruitType}
        view={view}
        onToggle={setFruitType}
        onViewChange={setView}
        onNewConversation={handleNewConversation}
        isStreaming={isStreaming}
      />
      {view === "chat" ? (
        <div className="flex flex-1 overflow-hidden">
          <FruitSidebar
            fruits={fruits}
            selectedId={selectedFruitId}
            onSelect={handleSelectFruit}
            isStreaming={isStreaming}
          />
          <ChatView
            conversation={conversation}
            streamingContent={streamingContent}
            isStreaming={isStreaming}
            error={error}
          />
        </div>
      ) : (
        <AnalyticsView />
      )}
    </div>
  );
}

function Header({
  fruitType,
  view,
  onToggle,
  onViewChange,
  onNewConversation,
  isStreaming,
}: {
  fruitType: "apple" | "orange";
  view: View;
  onToggle: (type: "apple" | "orange") => void;
  onViewChange: (view: View) => void;
  onNewConversation: () => void;
  isStreaming: boolean;
}) {
  return (
    <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold tracking-tight">
          Fruit Matchmaking
        </h1>
        <div className="flex rounded-lg border border-border overflow-hidden">
          <button
            onClick={() => onViewChange("chat")}
            className={cn(
              "px-3 py-1.5 text-sm font-medium transition-colors",
              view === "chat"
                ? "bg-primary text-white"
                : "bg-card hover:bg-[var(--color-card-hover)]"
            )}
          >
            Chat
          </button>
          <button
            onClick={() => onViewChange("analytics")}
            className={cn(
              "px-3 py-1.5 text-sm font-medium transition-colors",
              view === "analytics"
                ? "bg-primary text-white"
                : "bg-card hover:bg-[var(--color-card-hover)]"
            )}
          >
            Analytics
          </button>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {view === "chat" && (
          <>
            <div className="flex rounded-lg border border-border overflow-hidden">
              <button
                onClick={() => onToggle("apple")}
                className={cn(
                  "px-4 py-1.5 text-sm font-medium transition-colors",
                  fruitType === "apple"
                    ? "bg-apple text-white"
                    : "bg-card hover:bg-[var(--color-card-hover)]"
                )}
              >
                {"\uD83C\uDF4E"} Apples
              </button>
              <button
                onClick={() => onToggle("orange")}
                className={cn(
                  "px-4 py-1.5 text-sm font-medium transition-colors",
                  fruitType === "orange"
                    ? "bg-orange text-white"
                    : "bg-card hover:bg-[var(--color-card-hover)]"
                )}
              >
                {"\uD83C\uDF4A"} Oranges
              </button>
            </div>
            <button
              onClick={onNewConversation}
              disabled={isStreaming}
              className={cn(
                "btn-primary",
                isStreaming && "opacity-50 cursor-not-allowed"
              )}
            >
              {isStreaming ? "Creating\u2026" : "+ New Conversation"}
            </button>
          </>
        )}
      </div>
    </header>
  );
}

function FruitSidebar({
  fruits,
  selectedId,
  onSelect,
  isStreaming,
}: {
  fruits: FruitPreview[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  isStreaming: boolean;
}) {
  return (
    <aside className="w-80 flex-shrink-0 border-r border-border overflow-y-auto bg-card">
      {fruits.length === 0 && (
        <div className="p-6 text-center text-sm text-muted">
          No fruits yet. Click &quot;New Conversation&quot; to start!
        </div>
      )}
      {fruits.map((fruit) => {
        const isSelected = fruit.id === selectedId;
        const isPending = fruit.id === "__pending__";
        return (
          <button
            key={fruit.id}
            onClick={() => !isPending && onSelect(fruit.id)}
            disabled={isPending && !isStreaming}
            className={cn(
              "w-full text-left px-4 py-3 border-b border-border transition-colors",
              isSelected
                ? "bg-primary/10 border-l-2 border-l-primary"
                : "hover:bg-[var(--color-card-hover)]"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-sm">
                {fruitEmoji(fruit.id)}{" "}
                {isPending ? "Creating\u2026" : fruitLabel(fruit.id)}
              </span>
              {fruit.matchCount > 0 && (
                <span className="text-xs bg-pear/20 text-pear px-1.5 py-0.5 rounded-full">
                  {fruit.matchCount} matches
                </span>
              )}
            </div>
            {fruit.lastMessage && (
              <p className="mt-1 text-xs text-muted truncate">
                {fruit.lastMessage.content.slice(0, 80)}
              </p>
            )}
            {!isPending && (
              <p className="mt-0.5 text-xs text-muted">
                {formatRelativeTime(fruit.createdAt)}
              </p>
            )}
          </button>
        );
      })}
    </aside>
  );
}

function ChatView({
  conversation,
  streamingContent,
  isStreaming,
  error,
}: {
  conversation: ConversationData | null;
  streamingContent: string;
  isStreaming: boolean;
  error: string | null;
}) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages, streamingContent]);

  if (error) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-2xl mb-2">{"\u26A0\uFE0F"}</p>
          <p className="text-sm text-muted">{error}</p>
        </div>
      </main>
    );
  }

  if (!conversation) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="text-center text-muted">
          <p className="text-4xl mb-4">{"\uD83C\uDF4E\uD83E\uDD1D\uD83C\uDF4A"}</p>
          <p className="text-lg font-medium">Select a fruit or start a new conversation</p>
          <p className="text-sm mt-1">
            Choose a type above and click &quot;New Conversation&quot;
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col overflow-hidden">
      <div className="border-b border-border px-6 py-3 bg-card">
        <div className="flex items-center gap-2">
          <span className="text-lg">{fruitEmoji(conversation.id)}</span>
          <span className="font-medium">{fruitLabel(conversation.id)}</span>
          <span className="text-xs text-muted">
            {formatRelativeTime(conversation.createdAt)}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {conversation.messages.map((msg, i) => (
          <MessageBubble key={i} message={msg} />
        ))}

        {isStreaming && streamingContent && (
          <div className="flex justify-start">
            <div className="chat-bubble chat-bubble-assistant">
              <p className="whitespace-pre-wrap">{streamingContent}</p>
              <span className="inline-block w-2 h-4 bg-primary/60 animate-pulse ml-0.5" />
            </div>
          </div>
        )}

        {isStreaming && !streamingContent && conversation.messages.length > 0 && (
          <div className="flex justify-start">
            <div className="chat-bubble chat-bubble-assistant">
              <span className="flex gap-1">
                <span className="w-2 h-2 bg-muted rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-muted rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-muted rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </main>
  );
}

function MessageBubble({ message }: { message: Message }) {
  if (message.role === "system") {
    return (
      <div className="flex justify-center">
        <div className="chat-bubble chat-bubble-system">
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  const isUser = message.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "chat-bubble",
          isUser ? "chat-bubble-user" : "chat-bubble-assistant"
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        <p className="text-xs text-muted mt-1 text-right">
          {formatRelativeTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}

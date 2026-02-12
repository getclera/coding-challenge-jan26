"use client";

import { useMatchmakingStore } from "@/lib/store";

interface ConversationMessage {
  role: "fruit" | "system" | "matchmaker";
  speaker: string;
  content: string;
}

interface ConversationViewerProps {
  conversationId: string | null;
}

export function ConversationViewer({ conversationId }: ConversationViewerProps) {
  const conversation = useMatchmakingStore(
    (state) => state.conversations.find((c) => c.id === conversationId)
  );

  if (!conversationId) {
    return (
      <div className="flex flex-col items-center justify-center h-80 border-2 border-dashed rounded-[var(--radius-lg)]"
        style={{ borderColor: "var(--color-border)", background: "var(--color-background)" }}
      >
        <div className="text-6xl mb-4 opacity-20">🍎🍊</div>
        <p className="text-[var(--color-muted)] font-bold text-sm tracking-wide">
          Click New Apple or New Orange to start
        </p>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex flex-col items-center justify-center h-80 rounded-[var(--radius-lg)]" style={{ background: "var(--color-background)" }}>
        <div className="text-5xl mb-3 animate-pulse-subtle">🍐</div>
        <p className="text-[var(--color-muted)] font-medium">Loading conversation...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 py-4">
      {conversation.messages?.map((msg: any, idx: number) => (
        <MessageBubble key={idx} message={msg} index={idx} />
      ))}
    </div>
  );
}

function MessageBubble({ message, index }: { message: ConversationMessage; index: number }) {
  const isMatchmaker = message.role === "matchmaker";
  const isFruit = message.role === "fruit";
  const isSystem = message.role === "system";

  return (
    <div
      className={`flex animate-slide-in-${
        isMatchmaker ? "right" : isFruit ? "left" : "left"
      } ${
        isMatchmaker ? "justify-end" : isFruit ? "justify-start" : "justify-center"
      }`}
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div
        className={`rounded-[var(--radius-lg)] px-5 py-3.5 max-w-lg border-2 shadow-[var(--shadow-sm)] ${
          isMatchmaker
            ? "border-[var(--color-pear)]"
            : isFruit
            ? "border-[var(--color-primary)]"
            : "border-[var(--color-border)]"
        }`}
        style={{
          background: isMatchmaker
            ? "var(--color-pear)"
            : isFruit
            ? "rgba(184, 134, 11, 0.15)"
            : "var(--color-card)",
          color: isMatchmaker ? "#ffffff" : "var(--color-foreground)",
        }}
      >
        {!isSystem && (
          <div className="font-extrabold text-xs uppercase tracking-widest mb-2" style={{
            color: isMatchmaker ? "rgba(255, 255, 255, 0.85)" : "var(--color-primary)"
          }}>
            {message.speaker}
          </div>
        )}
        <div className={`leading-relaxed ${isSystem ? 'text-sm italic text-[var(--color-muted)] text-center' : 'text-base'}`}>
          {message.content}
        </div>
      </div>
    </div>
  );
}

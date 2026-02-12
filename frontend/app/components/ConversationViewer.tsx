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
      <div className="flex items-center justify-center h-64 bg-gray-50 dark:bg-gray-900 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-700">
        <p className="text-gray-500 dark:text-gray-400">
          Click New Apple or New Orange to start a conversation
        </p>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex items-center justify-center h-64 bg-gray-50 dark:bg-gray-900 rounded-lg">
        <p className="text-gray-500 dark:text-gray-400">Loading conversation...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 py-4">
      {conversation.messages?.map((msg: any, idx: number) => (
        <MessageBubble key={idx} message={msg} />
      ))}
    </div>
  );
}

function MessageBubble({ message }: { message: ConversationMessage }) {
  const isMatchmaker = message.role === "matchmaker";
  const isFruit = message.role === "fruit";
  const isSystem = message.role === "system";

  return (
    <div
      className={`flex ${
        isMatchmaker ? "justify-end" : isFruit ? "justify-start" : "justify-center"
      }`}
    >
      <div
        className={`rounded-lg px-4 py-3 max-w-lg ${
          isMatchmaker
            ? "bg-green-100 dark:bg-green-900 text-green-900 dark:text-green-100"
            : isFruit
            ? "bg-blue-100 dark:bg-blue-900 text-blue-900 dark:text-blue-100"
            : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm italic"
        }`}
      >
        {!isSystem && (
          <div className="font-semibold text-sm mb-1">{message.speaker}</div>
        )}
        <div className="text-base whitespace-pre-wrap">{message.content}</div>
      </div>
    </div>
  );
}

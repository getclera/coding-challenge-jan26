"use client";

import { useMatchmakingStore } from "@/lib/store";
import { NewConversationButton } from "./NewConversationButton";
import { ConversationViewer } from "./ConversationViewer";

export function ConversationSection() {
  const activeConversationId = useMatchmakingStore((state) => state.activeConversationId);

  return (
    <div className="space-y-6">
      <div className="flex gap-4 justify-center">
        <NewConversationButton type="apple" />
        <NewConversationButton type="orange" />
      </div>
      <ConversationViewer conversationId={activeConversationId} />
    </div>
  );
}

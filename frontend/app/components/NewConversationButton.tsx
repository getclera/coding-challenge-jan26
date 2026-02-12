"use client";

import { useState } from "react";
import { useMatchmakingStore } from "@/lib/store";

interface NewConversationButtonProps {
  type: "apple" | "orange";
}

export function NewConversationButton({ type }: NewConversationButtonProps) {
  const [loading, setLoading] = useState(false);
  const addConversation = useMatchmakingStore((state) => state.addConversation);
  const setActiveConversation = useMatchmakingStore((state) => state.setActiveConversation);

  async function handleClick() {
    setLoading(true);

    try {
      const endpoint = type === "apple"
        ? "get-incoming-apple"
        : "get-incoming-orange";

      const res = await fetch(`http://127.0.0.1:54321/functions/v1/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();

      if (data.success && data.conversation) {
        addConversation(data.conversation);
        setActiveConversation(data.conversation.id);
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (error) {
      console.error("Error creating conversation:", error);
      alert(`Failed to create ${type} conversation. Make sure the backend is running.`);
    } finally {
      setLoading(false);
    }
  }

  const emoji = type === "apple" ? "🍎" : "🍊";
  const label = type.charAt(0).toUpperCase() + type.slice(1);

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`px-6 py-3 rounded-lg font-semibold text-white transition-all ${
        loading
          ? "bg-gray-400 cursor-not-allowed"
          : type === "apple"
          ? "bg-red-500 hover:bg-red-600 active:scale-95"
          : "bg-orange-500 hover:bg-orange-600 active:scale-95"
      }`}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          Matching...
        </span>
      ) : (
        `New ${label} ${emoji}`
      )}
    </button>
  );
}

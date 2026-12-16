import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { startConversation } from "./api";
import type { Conversation, FruitType } from "./types";

interface ConversationState {
  live: Conversation[]; // started in this session
  activeId: string | null;
  pending: FruitType | null;
  justArrived: string | null; // reveal its messages one by one
  error: string | null;
  start: (type: FruitType) => Promise<Conversation | null>;
  show: (id: string) => void;
  doneRevealing: () => void;
}

const errorMessage = (error: unknown) =>
  error && typeof error === "object" && "message" in error ? String(error.message) : "Something went wrong";

export const useConversationStore = create<ConversationState>()(
  devtools(
    (set) => ({
      live: [],
      activeId: null,
      pending: null,
      justArrived: null,
      error: null,

      start: async (type) => {
        set({ pending: type, error: null });
        try {
          const conversation = { ...(await startConversation(type)), createdAt: new Date().toISOString() };
          set((state) => ({
            live: [conversation, ...state.live],
            activeId: conversation.fruit.id,
            justArrived: conversation.fruit.id,
            pending: null,
          }));
          return conversation;
        } catch (error) {
          set({ pending: null, error: errorMessage(error) });
          return null;
        }
      },

      show: (id) => set({ activeId: id, justArrived: null, error: null }),

      doneRevealing: () => set({ justArrived: null }),
    }),
    { name: "ConversationStore" },
  ),
);

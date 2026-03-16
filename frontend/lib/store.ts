import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

export interface FruitData {
  type: "apple" | "orange";
  attributes: Record<string, unknown>;
  preferences: Record<string, unknown>;
}

export interface MatchScore {
  candidateId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
}

export interface Match {
  id: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  llmResponse?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: "apple" | "orange";
  fruitData?: FruitData;
  messages: ConversationMessage[];
  status: "active" | "completed" | "error";
  createdAt: number;
}

export interface ConversationMessage {
  id: string;
  role: "system" | "fruit" | "matchmaker";
  content: string;
  isMatches?: boolean;
  topMatches?: MatchScore[];
  timestamp: number;
}

interface MatchmakingState {
  matches: Match[];
  conversations: Conversation[];

  activeConversationId: string | null;
  isLoading: boolean;
  error: string | null;

  setMatches: (matches: Match[]) => void;
  addMatch: (match: Match) => void;
  setActiveConversation: (id: string | null) => void;
  addConversation: (conversation: Conversation) => void;
  updateConversation: (
    id: string,
    updates: Partial<Omit<Conversation, "id">>
  ) => void;
  addMessageToConversation: (
    conversationId: string,
    message: ConversationMessage
  ) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState = {
  matches: [] as Match[],
  conversations: [] as Conversation[],
  activeConversationId: null as string | null,
  isLoading: false,
  error: null as string | null,
};

export const useMatchmakingStore = create<MatchmakingState>()(
  devtools(
    persist(
      (set) => ({
        ...initialState,

        setMatches: (matches) => set({ matches }),

        addMatch: (match) =>
          set((state) => ({
            matches: [match, ...state.matches],
          })),

        setActiveConversation: (id) => set({ activeConversationId: id }),

        addConversation: (conversation) =>
          set((state) => ({
            conversations: [conversation, ...state.conversations],
          })),

        updateConversation: (id, updates) =>
          set((state) => ({
            conversations: state.conversations.map((c) =>
              c.id === id ? { ...c, ...updates } : c
            ),
          })),

        addMessageToConversation: (conversationId, message) =>
          set((state) => ({
            conversations: state.conversations.map((conv) =>
              conv.id === conversationId
                ? { ...conv, messages: [...conv.messages, message] }
                : conv
            ),
          })),

        setLoading: (isLoading) => set({ isLoading }),

        setError: (error) => set({ error }),

        reset: () => set(initialState),
      }),
      {
        name: "matchmaking-storage",
        partialize: (state) => ({
          conversations: state.conversations,
          matches: state.matches,
        }),
      }
    ),
    { name: "MatchmakingStore" }
  )
);

export const selectActiveConversation = (state: MatchmakingState) =>
  state.conversations.find((c) => c.id === state.activeConversationId);

export const selectMatchCount = (state: MatchmakingState) =>
  state.matches.length;

export const selectSuccessRate = (state: MatchmakingState) => {
  const excellent = state.matches.filter((m) => m.mutualScore > 0.85).length;
  return state.matches.length > 0
    ? Math.round((excellent / state.matches.length) * 100)
    : 0;
};

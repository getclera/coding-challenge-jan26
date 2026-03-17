import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { runEffect, errorToUiMessage } from "./utils";
import { getConversations, getConversationThread, getMetrics } from "./api";
import type { DashboardMetrics } from "./api";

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
  metrics: DashboardMetrics | null;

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
  setMetrics: (metrics: DashboardMetrics | null) => void;
  reset: () => void;
  loadConversations: () => Promise<void>;
  loadConversationMessages: (conversationId: string) => Promise<void>;
  loadMetrics: () => Promise<void>;
}

const initialState = {
  matches: [] as Match[],
  conversations: [] as Conversation[],
  metrics: null as DashboardMetrics | null,
  activeConversationId: null as string | null,
  isLoading: false,
  error: null as string | null,
};

export const useMatchmakingStore = create<MatchmakingState>()(
  devtools(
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

        setMetrics: (metrics) => set({ metrics }),

        reset: () => set(initialState),

        loadMetrics: async () => {
          runEffect(getMetrics())
            .then((metrics) => set({ metrics }))
            .catch(() => { /* keep previous metrics on error */ });
        },

        loadConversations: async () => {
          set({ isLoading: true, error: null });
          runEffect(getConversations())
            .then((conversations) => {
              set((state) => {
                const fromApi = conversations.map((c) => {
                  const normalizedId = c.id.replace(/^conversation:/, "");
                  const existing = state.conversations.find((conv) => conv.id === normalizedId);
                  return (
                    existing ?? {
                      id: normalizedId,
                      type: c.fruit_type,
                      status: c.status,
                      createdAt: new Date(c.created_at).getTime(),
                      messages: [],
                    }
                  );
                });
                const apiIds = new Set(fromApi.map((c) => c.id));
                // Keep optimistic (active) conversations not yet returned by the API
                const optimistic = state.conversations.filter(
                  (c) => c.status === "active" && !apiIds.has(c.id)
                );
                return {
                  conversations: [...optimistic, ...fromApi],
                  isLoading: false,
                  error: null,
                };
              });
            })
            .catch((err) => {
              set({
                isLoading: false,
                error: errorToUiMessage(err),
              });
            });
        },

        loadConversationMessages: async (conversationId: string) => {
          set({ error: null });
          runEffect(getConversationThread(conversationId))
            .then((messages) => {
              set((state) => ({
                conversations: state.conversations.map((conv) =>
                  conv.id === conversationId
                    ? {
                        ...conv,
                        messages: messages.map((m) => ({
                          id: m.id,
                          role: m.role,
                          content: m.content,
                          isMatches: m.is_matches,
                          topMatches: m.top_matches,
                          timestamp: new Date(m.created_at).getTime(),
                        })),
                      }
                    : conv
                ),
                error: null,
              }));
            })
            .catch((err) => {
              set({ error: errorToUiMessage(err) });
            });
        },
      }),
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

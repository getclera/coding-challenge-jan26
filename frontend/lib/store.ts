import {create} from "zustand";
import {devtools} from "zustand/middleware";
import type {FruitMetrics, FruitResponse, MatchResponse,} from "./api";
import {clearDatabase, getIncomingFruit, getMetrics, seedDatabase} from "./api";

// =============================================================================
// Types
// =============================================================================

export interface ConversationState {
  /** The incoming fruit that initiated the conversation */
  fruit: FruitResponse;
  /** The matches found for this fruit */
  matches: MatchResponse[];
  /** The LLM-generated consultant response */
  consultantResponse: string;
  /** Response time in milliseconds */
  responseTimeMs: number;
}

export interface GlobalMetrics {
  counts: {
    apples: number;
    oranges: number;
    totalMatches: number;
  };
  appleMetrics: FruitMetrics | null;
  orangeMetrics: FruitMetrics | null;
}

// =============================================================================
// Store State
// =============================================================================

interface MatchmakingState {
  // Current conversation
  conversation: ConversationState | null;

  // Global metrics
  metrics: GlobalMetrics | null;
  isLoadingMetrics: boolean;

  // UI State
  isLoading: boolean;
  error: string | null;

  // Database state
  isSeeding: boolean;
  seedError: string | null;

  // Actions
  startNewConversation: (fruitType: "apple" | "orange") => Promise<void>;
  clearConversation: () => void;
  seedDatabase: () => Promise<void>;
  clearDatabase: () => Promise<void>;
  fetchMetrics: () => Promise<void>;
  setError: (error: string | null) => void;
  reset: () => void;
}

// =============================================================================
// Initial State
// =============================================================================

const initialState = {
  conversation: null,
  metrics: null,
  isLoadingMetrics: false,
  isLoading: false,
  error: null,
  isSeeding: false,
  seedError: null,
};

// =============================================================================
// Store
// =============================================================================

export const useMatchmakingStore = create<MatchmakingState>()(
    devtools(
        (set, get) => ({
          ...initialState,

          startNewConversation: async (fruitType: "apple" | "orange") => {
            set({isLoading: true, error: null});

            try {
              const response = await getIncomingFruit(fruitType);

              if (!response.success) {
                throw new Error("Failed to get incoming fruit");
              }

              set({
                conversation: {
                  fruit: response.fruit,
                  matches: response.matches,
                  consultantResponse: response.consultantResponse,
                  responseTimeMs: response.responseTimeMs,
                },
                isLoading: false,
                error: null,
              });
            } catch (error) {
              set({
                isLoading: false,
                error: error instanceof Error ? error.message : "Unknown error",
              });
            }
          },

          clearConversation: () => {
            set({conversation: null, error: null});
          },

          seedDatabase: async () => {
            set({isSeeding: true, seedError: null});

            try {
              const response = await seedDatabase();

              if (!response.success) {
                throw new Error(response.message || "Failed to seed database");
              }

              set({isSeeding: false, seedError: null});
            } catch (error) {
              set({
                isSeeding: false,
                seedError: error instanceof Error ? error.message : "Unknown error",
              });
            }
          },

          clearDatabase: async () => {
            set({isSeeding: true, seedError: null});

            try {
              const response = await clearDatabase();

              if (!response.success) {
                throw new Error(response.message || "Failed to clear database");
              }

              set({
                isSeeding: false,
                seedError: null,
                conversation: null,
                metrics: null,
              });
            } catch (error) {
              set({
                isSeeding: false,
                seedError: error instanceof Error ? error.message : "Unknown error",
              });
            }
          },

          fetchMetrics: async () => {
            set({isLoadingMetrics: true});

            try {
              const response = await getMetrics();

              if (!response.success) {
                throw new Error("Failed to fetch metrics");
              }

              set({
                metrics: response.data,
                isLoadingMetrics: false,
              });
            } catch (error) {
              console.error("Failed to fetch metrics:", error);
              set({isLoadingMetrics: false});
            }
          },

          setError: (error) => set({error}),

          reset: () => set(initialState),
        }),
        {name: "MatchmakingStore"}
    )
);

// =============================================================================
// Selectors
// =============================================================================

export const selectConversation = (state: MatchmakingState) => state.conversation;
export const selectIsLoading = (state: MatchmakingState) => state.isLoading;
export const selectError = (state: MatchmakingState) => state.error;
export const selectMatches = (state: MatchmakingState) =>
    state.conversation?.matches ?? [];
export const selectTopMatch = (state: MatchmakingState) =>
    state.conversation?.matches[0] ?? null;
export const selectFruit = (state: MatchmakingState) =>
    state.conversation?.fruit ?? null;
export const selectConsultantResponse = (state: MatchmakingState) =>
    state.conversation?.consultantResponse ?? "";
export const selectMetrics = (state: MatchmakingState) => state.metrics;
export const selectIsLoadingMetrics = (state: MatchmakingState) => state.isLoadingMetrics;

import {create} from "zustand";
import {devtools} from "zustand/middleware";
import type {FruitMetrics, FruitResponse, MatchResponse,} from "./api";
import {
  clearDatabase,
  getIncomingAppleStreaming,
  getIncomingOrangeStreaming,
  getMetrics,
  seedDatabase
} from "./api";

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

/** Session result for tracking best matches across sessions (in-memory only) */
export interface SessionResult {
  fruitType: "apple" | "orange";
  bestMatchScore: number;
  responseTimeMs: number;
  timestamp: number;
}

// =============================================================================
// Store State
// =============================================================================

interface MatchmakingState {
  // Current conversation
  conversation: ConversationState | null;

  // Session history (in-memory, tracks best matches across sessions)
  sessionHistory: SessionResult[];

  // Global metrics
  metrics: GlobalMetrics | null;
  isLoadingMetrics: boolean;

  // UI State
  isLoading: boolean;
  isStreaming: boolean;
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
  clearSessionHistory: () => void;
}

// =============================================================================
// Initial State
// =============================================================================

const initialState = {
  conversation: null,
  sessionHistory: [] as SessionResult[],
  metrics: null,
  isLoadingMetrics: false,
  isLoading: false,
  isStreaming: false,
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
            set({isLoading: true, isStreaming: false, error: null, conversation: null});

            try {
              const streamingFn = fruitType === "apple"
                  ? getIncomingAppleStreaming
                  : getIncomingOrangeStreaming;

              await streamingFn({
                onFruit: (data) => {
                  // Show fruit and matches immediately
                  set({
                    conversation: {
                      fruit: data.fruit,
                      matches: data.matches,
                      consultantResponse: "",
                      responseTimeMs: 0,
                    },
                    isLoading: false,
                    isStreaming: true,
                  });

                  // Optimistically update session history for immediate UI feedback
                  const bestMatchScore = data.matches[0]?.mutualScore ?? 0;
                  const sessionResult: SessionResult = {
                    fruitType: data.fruit.type,
                    bestMatchScore,
                    responseTimeMs: 0, // Will be updated in onDone
                    timestamp: Date.now(),
                  };

                  set({
                    sessionHistory: [...get().sessionHistory, sessionResult],
                  });

                  // Update global metrics from database (backend updated them before sending fruit
                  // event)
                  get().fetchMetrics();
                },
                onConsultantChunk: (chunk) => {
                  // Append chunk to consultant response
                  const currentConversation = get().conversation;
                  if (currentConversation) {
                    set({
                      conversation: {
                        ...currentConversation,
                        consultantResponse: currentConversation.consultantResponse + chunk,
                      },
                    });
                  }
                },
                onDone: (responseTimeMs) => {
                  // Update response time and mark streaming as complete
                  const currentConversation = get().conversation;
                  if (currentConversation) {
                    set({
                      conversation: {
                        ...currentConversation,
                        responseTimeMs,
                      },
                      isStreaming: false,
                    });

                    // Update the last session history entry with actual response time
                    const history = [...get().sessionHistory];
                    if (history.length > 0) {
                      history[history.length - 1].responseTimeMs = responseTimeMs;
                      set({sessionHistory: history});
                    }

                    // Final metrics refresh
                    get().fetchMetrics();
                  }
                },
                onError: (error) => {
                  set({
                    isLoading: false,
                    isStreaming: false,
                    error,
                  });
                },
              });
            } catch (error) {
              set({
                isLoading: false,
                isStreaming: false,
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
                sessionHistory: [],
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

          clearSessionHistory: () => set({sessionHistory: []}),
        }),
        {name: "MatchmakingStore"}
    )
);

// =============================================================================
// Selectors
// =============================================================================

export const selectConversation = (state: MatchmakingState) => state.conversation;
export const selectIsLoading = (state: MatchmakingState) => state.isLoading;
export const selectIsStreaming = (state: MatchmakingState) => state.isStreaming;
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
export const selectSessionHistory = (state: MatchmakingState) => state.sessionHistory;

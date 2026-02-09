import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

// =============================================================================
// SHARED CONFIG (imported from single source of truth)
// =============================================================================

import {
  type AdminConfig,
  DEFAULT_ADMIN_CONFIG,
  LLM_MODELS,
} from "@shared/config";

// Re-export for convenience so existing consumers don't break
export { type AdminConfig, DEFAULT_ADMIN_CONFIG, LLM_MODELS };

// =============================================================================
// STORE STATE
// =============================================================================

interface MatchmakingState {
  // Config
  matchConfig: AdminConfig;

  // UI State
  isLoading: boolean;
  error: string | null;

  // Actions
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  setMatchConfig: (config: Partial<AdminConfig>) => void;
  resetMatchConfig: () => void;
  reset: () => void;
}

// =============================================================================
// INITIAL STATE
// =============================================================================

const initialState = {
  matchConfig: DEFAULT_ADMIN_CONFIG,
  isLoading: false,
  error: null,
};

// =============================================================================
// STORE
// =============================================================================

export const useMatchmakingStore = create<MatchmakingState>()(
  devtools(
    persist(
      (set) => ({
        ...initialState,

        setLoading: (isLoading) => set({ isLoading }),

        setError: (error) => set({ error }),

        setMatchConfig: (config) =>
          set((state) => ({
            matchConfig: { ...state.matchConfig, ...config },
          })),

        resetMatchConfig: () => set({ matchConfig: DEFAULT_ADMIN_CONFIG }),

        reset: () => set(initialState),
      }),
      {
        name: "matchmaking-storage",
        partialize: (state) => ({
          matchConfig: state.matchConfig,
        }),
      }
    ),
    { name: "MatchmakingStore" }
  )
);

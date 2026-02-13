import { create } from "zustand";

export interface FruitPreview {
  id: string;
  attributes: Record<string, unknown>;
  communication: { attributes: string; preferences: string };
  createdAt: string;
  lastMessage?: { role: string; content: string; timestamp: string };
  messageCount: number;
  matchCount: number;
}

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
}

export interface ConversationData {
  id: string;
  attributes: Record<string, unknown>;
  communication: { attributes: string; preferences: string };
  messages: Message[];
  createdAt: string;
}

export type View = "chat" | "analytics";

interface State {
  fruits: FruitPreview[];
  selectedFruitId: string | null;
  conversation: ConversationData | null;
  fruitType: "apple" | "orange";
  view: View;
  isStreaming: boolean;
  streamingContent: string;
  error: string | null;
}

interface Actions {
  setFruits: (fruits: FruitPreview[]) => void;
  selectFruit: (id: string | null) => void;
  setConversation: (conv: ConversationData | null) => void;
  setFruitType: (type: "apple" | "orange") => void;
  setView: (view: View) => void;
  setStreaming: (streaming: boolean) => void;
  appendToken: (token: string) => void;
  resetStream: () => void;
  setError: (error: string | null) => void;
  addFruit: (fruit: FruitPreview) => void;
}

export const useStore = create<State & Actions>()((set) => ({
  fruits: [],
  selectedFruitId: null,
  conversation: null,
  fruitType: "apple",
  view: "chat",
  isStreaming: false,
  streamingContent: "",
  error: null,

  setFruits: (fruits) => set({ fruits }),
  selectFruit: (id) => set({ selectedFruitId: id }),
  setConversation: (conversation) => set({ conversation }),
  setFruitType: (fruitType) => set({ fruitType }),
  setView: (view) => set({ view }),
  setStreaming: (isStreaming) => set({ isStreaming }),
  appendToken: (token) =>
    set((s) => ({ streamingContent: s.streamingContent + token })),
  resetStream: () => set({ streamingContent: "" }),
  setError: (error) => set({ error }),
  addFruit: (fruit) => set((s) => ({ fruits: [fruit, ...s.fruits] })),
}));

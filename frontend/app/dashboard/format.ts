import type { FruitType, PreferenceKey } from "@/lib/types";

export const EMOJI: Record<FruitType, string> = { apple: "🍎", orange: "🍊" };

export const otherType = (type: FruitType): FruitType => (type === "apple" ? "orange" : "apple");
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);

/** "fruit:⟨2v2lavlkn0⟩" -> "2v2lav" */
export const shortId = (id: string) => {
  const bare = id.replace(/^fruit:/, "").replace(/[⟨⟩]/g, "");
  return /^(apple|orange)_\d+$/.test(bare) ? bare : bare.slice(0, 6); // keep seed ids whole
};

export const conversationHref = (id: string) => `/dashboard/conversations?id=${encodeURIComponent(id)}`;

export const FEATURE: Record<PreferenceKey, string> = {
  hasWorm: "worm",
  hasChemicals: "chemicals",
  hasStem: "stem",
  hasLeaf: "leaf",
  shineFactor: "shine",
  size: "size",
  weight: "weight",
};

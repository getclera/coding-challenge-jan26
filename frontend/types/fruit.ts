/**
 * Shared type definitions for fruits, matches, and attributes
 */

export type ShineFactor = "dull" | "neutral" | "shiny" | "extraShiny";

export interface FruitAttributes {
  size: number | null;
  weight: number | null;
  hasStem: boolean | null;
  hasLeaf: boolean | null;
  hasWorm: boolean | null;
  shineFactor: ShineFactor | null;
  hasChemicals: boolean | null;
}

export interface NumberRange {
  min?: number;
  max?: number;
}

export interface PreferenceAttributes {
  size?: NumberRange;
  weight?: NumberRange;
  hasStem?: boolean;
  hasLeaf?: boolean;
  hasWorm?: boolean;
  shineFactor?: ShineFactor | ShineFactor[];
  hasChemicals?: boolean;
}

export interface FruitPreferences {
  mustHaves: PreferenceAttributes;
  niceToHaves: PreferenceAttributes;
}

export interface Fruit {
  id: string;
  type: "apple" | "orange";
  name?: string;
  attributes: FruitAttributes;
  preferences: FruitPreferences;
  verified: boolean;
  createdAt: string;
}

export interface Match {
  id: string;
  appleId: string;
  orangeId: string;
  appleToOrangeScore: number;
  orangeToAppleScore: number;
  mutualScore: number;
  appleToOrangeCompleteness?: number;
  orangeToAppleCompleteness?: number;
  combinedCompleteness?: number;
  announcement: string;
  createdAt: string;
  apple: Fruit;
  orange: Fruit;
}

/**
 * Fruit name lists for generating friendly identifiers
 */

export const APPLE_NAMES = [
  "Crimson", "Ruby", "Scarlet", "Cherry", "Garnet",
  "Vermillion", "Cardinal", "Rusty", "Copper", "Sunset",
  "Autumn", "Harvest", "Maple", "Cider", "Honey",
  "Golden", "Amber", "Sunny", "Coral", "Rosy",
  "Blush", "Pink", "Rose", "Candy", "Sweet",
  "Tart", "Crisp", "Juicy", "Fresh", "Zesty",
  "Bright", "Shiny", "Glossy", "Pearl", "Gem",
  "Star", "Nova", "Spark", "Flame", "Ember"
];

export const ORANGE_NAMES = [
  "Citrus", "Tangy", "Zesty", "Sunny", "Bright",
  "Radiant", "Glowing", "Vibrant", "Tropical", "Juicy",
  "Nectar", "Mango", "Papaya", "Peach", "Apricot",
  "Amber", "Honey", "Golden", "Sunset", "Dawn",
  "Coral", "Salmon", "Terracotta", "Copper", "Bronze",
  "Ginger", "Spice", "Cinnamon", "Clove", "Nutmeg",
  "Valencia", "Seville", "Mandarin", "Clementine", "Cara",
  "Navel", "Blood", "Bergamot", "Kumquat", "Tangerine"
];

/**
 * Generate a unique fruit name
 * Format: NameXXX (e.g., Crimson247)
 */
export function generateFruitName(type: "apple" | "orange"): string {
  const names = type === "apple" ? APPLE_NAMES : ORANGE_NAMES;
  const randomName = names[Math.floor(Math.random() * names.length)];
  const randomNumber = Math.floor(Math.random() * 1000);
  return `${randomName}${randomNumber}`;
}

/**
 * Generate a seeded fruit name (for consistent seed data)
 */
export function generateSeededFruitName(type: "apple" | "orange", seed: number): string {
  const names = type === "apple" ? APPLE_NAMES : ORANGE_NAMES;
  const nameIndex = seed % names.length;
  const numberSuffix = seed;
  return `${names[nameIndex]}${numberSuffix}`;
}

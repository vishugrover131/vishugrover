import type { DatingIntent } from "@/types/database";

// Fixed chip-select lists for onboarding. Kept as flat string[] since
// `profiles.interests` / `profiles.food_preferences` are plain text[] columns
// with no lookup table backing them.
export const INTEREST_OPTIONS: string[] = [
  "Travel",
  "Music",
  "Movies & TV",
  "Foodie",
  "Fitness",
  "Reading",
  "Gaming",
  "Art",
  "Photography",
  "Dancing",
  "Hiking",
  "Yoga",
  "Cooking",
  "Pets",
  "Startups",
  "Sports",
];

export const FOOD_PREFERENCE_OPTIONS: string[] = [
  "Vegetarian",
  "Vegan",
  "Non-vegetarian",
  "Eggetarian",
  "Jain",
  "Halal",
  "Gluten-free",
  "No restrictions",
];

export const DATING_INTENT_OPTIONS: { value: DatingIntent; label: string }[] = [
  { value: "serious", label: "Serious" },
  { value: "casual", label: "Casual" },
  { value: "friendship_first", label: "Friendship-first" },
];

export const REPORT_REASONS: string[] = [
  "Fake profile",
  "Inappropriate behavior",
  "Harassment",
  "Underage",
  "Other",
];

export type BudgetTier = '₱' | '₱₱' | '₱₱₱';
export type TimeBucket = '15 mins' | '30 mins' | '45+ mins';
export type SkillLevel = 'Zero Experience' | 'Beginner' | 'Confident';
export type HeatLevel = 'Low' | 'Medium-Low' | 'Medium' | 'Medium-High' | 'High' | 'Off';

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: string;
  isPantryStaple: boolean;
  isOptional?: boolean;
  substitutes: string[];
}

export interface RecipeStep {
  stepNumber: number;
  instruction: string;
  heatLevel: HeatLevel;
  sensoryCue: string;
  timerSeconds: number;
}

export interface RecipeTroubleshooting {
  issue: string;
  fix: string;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  budgetTier: BudgetTier;
  estimatedCostPhp: number;
  prepTimeMins: number;
  cookTimeMins: number;
  totalTimeMins: number;
  timeBucket: TimeBucket;
  skillLevel: SkillLevel;
  servings: number;
  accentColor: string;
  iconName: string;
  imageUri?: string;
  coverPreset?: string;
  isCustom?: boolean;
  whyItFits: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  troubleshooting: RecipeTroubleshooting[];
}

export interface PantryItem {
  id: string;
  name: string;
  icon: string;
  unit: string;
  defaultAmount: string;
  category?: string;
  isCustom?: boolean;
}

export interface PantryCategory {
  category: string;
  items: PantryItem[];
}

export interface CookingLogEntry {
  id: string;
  recipeId: string;
  recipeTitle: string;
  cookedAt: string;
  notes?: string;
}

export interface BasicsStep {
  stepNumber: number;
  title: string;
  instruction: string;
  heatLevel: HeatLevel;
  tip?: string;
}

export interface BasicsMistake {
  mistake: string;
  cause: string;
  solution: string;
}

export interface BasicsGuide {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  category: string;
  readTime: string;
  overview: string;
  keyTakeaways: string[];
  steps: BasicsStep[];
  commonMistakes: BasicsMistake[];
}

export interface PantryMatchResult {
  recipe: Recipe;
  matchCount: number;
  totalCount: number;
  matchPercentage: number;
  missingIngredients: RecipeIngredient[];
  readyToCook: boolean;
}

export type MealSlot = 'almusal' | 'tanghalian' | 'hapunan';

export interface MealPlanEntry {
  dayIndex: number; // 0 (Mon) - 6 (Sun)
  mealSlot: MealSlot;
  recipeId: string;
}

export type PalengkeCategory =
  | 'Karne'
  | 'Isda & Seafood'
  | 'Gulay & Prutas'
  | 'Sari-Sari Staples';

export interface PalengkeChecklistItem {
  itemKey: string;
  name: string;
  amount: string;
  category: PalengkeCategory;
  estimatedCostPhp: number;
  defaultEstimatedCostPhp?: number;
  hasCustomPrice?: boolean;
  isChecked: boolean;
  inPantry: boolean;
  recipeCount: number;
}

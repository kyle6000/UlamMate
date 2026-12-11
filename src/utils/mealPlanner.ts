import {
  MealPlanEntry,
  MealSlot,
  PalengkeCategory,
  PalengkeChecklistItem,
  PantryItem,
  Recipe,
  RecipeIngredient,
} from '../types';
import {
  normalizeAndPriceIngredient,
  ParsedAmount,
  parseRawIngredientAmount,
} from './palengkePricing';

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const MEAL_SLOT_META: {
  slot: MealSlot;
  label: string;
  subtitle: string;
  icon: 'sunny-outline' | 'partly-sunny-outline' | 'moon-outline';
}[] = [
  {
    slot: 'almusal',
    label: 'Almusal',
    subtitle: 'Breakfast',
    icon: 'sunny-outline',
  },
  {
    slot: 'tanghalian',
    label: 'Tanghalian (or Baon)',
    subtitle: 'Lunch / Packed Meal',
    icon: 'partly-sunny-outline',
  },
  {
    slot: 'hapunan',
    label: 'Hapunan',
    subtitle: 'Dinner',
    icon: 'moon-outline',
  },
];

const MORNING_FRIENDLY_IDS = new Set([
  'scrambled-egg-tomatoes',
  'tortang-talong',
  'ginisang-sardinas-egg',
  'corned-beef-guisado',
  'arroz-caldo',
  'tortang-giniling',
  'ginisang-pechay-tokwa',
  'canned-tuna-sisig',
]);

const KARNE_KEYWORDS = [
  'pork',
  'baboy',
  'liempo',
  'kasim',
  'chicken',
  'manok',
  'beef',
  'baka',
  'giniling',
  'meatball',
  'hotdog',
  'corned beef',
  'liver',
  'atay',
  'egg',
  'itlog',
];

const ISDA_KEYWORDS = [
  'bangus',
  'fish',
  'isda',
  'tilapia',
  'galunggong',
  'squid',
  'pusit',
  'shrimp',
  'hipon',
  'tuna',
  'sardines',
  'sardinas',
  'tahong',
  'crab',
];

const GULAY_KEYWORDS = [
  'eggplant',
  'talong',
  'tomato',
  'kamatis',
  'kangkong',
  'sayote',
  'potato',
  'patatas',
  'carrot',
  'cabbage',
  'repolyo',
  'sitaw',
  'string_beans',
  'radish',
  'labanos',
  'pechay',
  'taro',
  'gabi',
  'garlic',
  'bawang',
  'onion',
  'sibuyas',
  'ginger',
  'luya',
  'calamansi',
  'chili',
  'sili',
  'okra',
  'kalabasa',
  'squash',
  'ampalaya',
  'malunggay',
  'banana',
  'saba',
  'pineapple',
  'corn',
  'bell_pepper',
  'green_peas',
];

export function categorizeIngredientForPalengke(
  ing: RecipeIngredient
): PalengkeCategory {
  const text = `${ing.id} ${ing.name}`.toLowerCase();
  // Condiments & sauces (e.g. fish_sauce, oyster_sauce) belong in Sari-Sari Staples
  if (text.includes('sauce') || text.includes('patis')) return 'Sari-Sari Staples';
  // Canned proteins (e.g. corned_beef, canned_sardines) before vegetable keywords like "corn"
  if (text.includes('corned beef') || text.includes('corned_beef')) return 'Karne';
  if (text.includes('eggplant') || text.includes('talong')) return 'Gulay & Prutas';
  if (KARNE_KEYWORDS.some((kw) => text.includes(kw))) return 'Karne';
  if (ISDA_KEYWORDS.some((kw) => text.includes(kw))) return 'Isda & Seafood';
  if (GULAY_KEYWORDS.some((kw) => text.includes(kw))) return 'Gulay & Prutas';
  return 'Sari-Sari Staples';
}

function doesVibeMatchRecipe(vibe: string, recipe: Recipe): boolean {
  const cat = (recipe.category || '').toLowerCase();
  const title = (recipe.title || '').toLowerCase();
  switch (vibe) {
    case 'soups':
      return cat.includes('soup') || cat.includes('sabaw') || title.includes('sinigang') || title.includes('tinola') || title.includes('nilaga');
    case 'pantry':
      return recipe.estimatedCostPhp <= 150 || cat.includes('pantry') || cat.includes('egg') || cat.includes('canned');
    case 'quick':
      return recipe.totalTimeMins <= 20;
    case 'stews':
      return cat.includes('stew') || title.includes('adobo') || title.includes('menudo') || title.includes('afritada');
    case 'gulay':
      return cat.includes('veggie') || cat.includes('vegetable') || cat.includes('gulay') || title.includes('pinakbet') || title.includes('munggo');
    case 'seafood':
      return cat.includes('seafood') || cat.includes('fish') || title.includes('bangus') || title.includes('pusit') || title.includes('isda');
    default:
      return false;
  }
}

export function autoFillWeeklyPlan(
  recipes: Recipe[],
  pantryIds: string[],
  customPantryItems: PantryItem[],
  prefs: {
    kusinaVibes?: string[];
    skillLevel?: string;
    budgetTier?: 'tipid' | 'sulit' | 'handaan';
  } | null
): MealPlanEntry[] {
  if (recipes.length === 0) return [];

  const pantrySet = new Set(pantryIds);
  const customNames = customPantryItems
    .filter((item) => pantrySet.has(item.id))
    .map((item) => item.name.toLowerCase());

  const targetBudgetSymbol =
    prefs?.budgetTier === 'tipid'
      ? '₱'
      : prefs?.budgetTier === 'handaan'
      ? '₱₱₱'
      : '₱₱';

  const vibes = prefs?.kusinaVibes ?? [];

  const scoreRecipeForSlot = (recipe: Recipe, slot: MealSlot): number => {
    let score = 0;

    // 1. Budget match
    if (recipe.budgetTier === targetBudgetSymbol) score += 3;
    else if (
      prefs?.budgetTier === 'tipid' &&
      recipe.estimatedCostPhp <= 150
    ) {
      score += 2;
    }

    // 2. Vibe preferences
    if (vibes.length > 0 && vibes.some((v) => doesVibeMatchRecipe(v, recipe))) {
      score += 2.5;
    }

    // 3. Pantry ingredient match ratio
    const totalIngs = Math.max(1, recipe.ingredients.length);
    let matched = 0;
    for (const ing of recipe.ingredients) {
      if (
        pantrySet.has(ing.id) ||
        customNames.some((n) => ing.name.toLowerCase().includes(n))
      ) {
        matched++;
      }
    }
    score += (matched / totalIngs) * 4;

    // 4. Meal slot fit
    if (slot === 'almusal') {
      if (MORNING_FRIENDLY_IDS.has(recipe.id) || recipe.totalTimeMins <= 20) {
        score += 3.5;
      }
    } else if (slot === 'tanghalian') {
      if (!MORNING_FRIENDLY_IDS.has(recipe.id)) score += 1.5;
    } else if (slot === 'hapunan') {
      if (recipe.totalTimeMins >= 20) score += 1.5;
    }

    // Small random tie-breaker for variety across regenerations
    score += Math.random() * 1.2;
    return score;
  };

  const result: MealPlanEntry[] = [];
  const usedYesterday = new Set<string>();

  for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
    const usedToday = new Set<string>();

    for (const { slot } of MEAL_SLOT_META) {
      const scored = recipes
        .map((recipe) => ({
          recipe,
          score: scoreRecipeForSlot(recipe, slot),
        }))
        .sort((a, b) => b.score - a.score);

      // Prefer a dish not used today and not used yesterday
      let chosen = scored.find(
        (item) =>
          !usedToday.has(item.recipe.id) && !usedYesterday.has(item.recipe.id)
      )?.recipe;

      // Fallback: not used today
      if (!chosen) {
        chosen = scored.find((item) => !usedToday.has(item.recipe.id))?.recipe;
      }

      // Final fallback
      if (!chosen) {
        chosen = scored[0]?.recipe;
      }

      if (chosen) {
        usedToday.add(chosen.id);
        result.push({
          dayIndex,
          mealSlot: slot,
          recipeId: chosen.id,
        });
      }
    }

    usedYesterday.clear();
    usedToday.forEach((id) => usedYesterday.add(id));
  }

  return result;
}

export function buildPalengkeChecklist(
  plans: MealPlanEntry[],
  recipes: Recipe[],
  pantryIds: string[],
  customPantryItems: PantryItem[],
  checkedMap: Record<string, boolean>,
  customPricesMap: Record<string, number> = {}
): {
  missingByCategory: Record<PalengkeCategory, PalengkeChecklistItem[]>;
  categorySubtotals: Record<PalengkeCategory, number>;
  inPantryItems: PalengkeChecklistItem[];
  totalNeededPhp: number;
  remainingToBuyPhp: number;
  totalMarketBudgetPhp: number;
} {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const pantrySet = new Set(pantryIds);
  const customCheckedNames = customPantryItems
    .filter((item) => pantrySet.has(item.id))
    .map((item) => item.name.trim().toLowerCase());

  const aggregated = new Map<
    string,
    {
      itemKey: string;
      name: string;
      parsedAmounts: ParsedAmount[];
      category: PalengkeCategory;
      inPantry: boolean;
      recipeCount: number;
    }
  >();

  for (const plan of plans) {
    const recipe = recipeMap.get(plan.recipeId);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      const key = ing.id.toLowerCase();
      const inPantry =
        pantrySet.has(ing.id) ||
        customCheckedNames.some(
          (cname) =>
            cname.length > 0 &&
            (ing.name.toLowerCase().includes(cname) ||
              cname.includes(ing.name.toLowerCase()))
        );

      const parsed = parseRawIngredientAmount(ing.amount, ing.id);
      const existing = aggregated.get(key);
      if (existing) {
        existing.recipeCount += 1;
        existing.parsedAmounts.push(parsed);
        existing.inPantry = existing.inPantry || inPantry;
      } else {
        aggregated.set(key, {
          itemKey: key,
          name: ing.name,
          parsedAmounts: [parsed],
          category: categorizeIngredientForPalengke(ing),
          inPantry,
          recipeCount: 1,
        });
      }
    }
  }

  const missingByCategory: Record<PalengkeCategory, PalengkeChecklistItem[]> = {
    Karne: [],
    'Isda & Seafood': [],
    'Gulay & Prutas': [],
    'Sari-Sari Staples': [],
  };
  const categorySubtotals: Record<PalengkeCategory, number> = {
    Karne: 0,
    'Isda & Seafood': 0,
    'Gulay & Prutas': 0,
    'Sari-Sari Staples': 0,
  };
  const inPantryItems: PalengkeChecklistItem[] = [];
  let totalNeededPhp = 0;
  let remainingToBuyPhp = 0;
  let totalMarketBudgetPhp = 0;

  for (const entry of aggregated.values()) {
    const { buyingAmount, estimatedCostPhp: defaultEstimatedCostPhp } =
      normalizeAndPriceIngredient(
        { id: entry.itemKey, name: entry.name },
        entry.parsedAmounts,
        entry.category
      );
    const customPrice = customPricesMap[entry.itemKey];
    const hasCustomPrice =
      typeof customPrice === 'number' && Number.isFinite(customPrice) && customPrice >= 0;
    const estimatedCostPhp = hasCustomPrice
      ? Math.round(customPrice)
      : defaultEstimatedCostPhp;
    const isChecked = Boolean(checkedMap[entry.itemKey]);
    const item: PalengkeChecklistItem = {
      itemKey: entry.itemKey,
      name: entry.name,
      amount: buyingAmount,
      category: entry.category,
      estimatedCostPhp,
      defaultEstimatedCostPhp,
      hasCustomPrice,
      isChecked,
      inPantry: entry.inPantry,
      recipeCount: entry.recipeCount,
    };

    totalNeededPhp += estimatedCostPhp;

    if (entry.inPantry) {
      inPantryItems.push(item);
    } else {
      missingByCategory[entry.category].push(item);
      categorySubtotals[entry.category] += estimatedCostPhp;
      totalMarketBudgetPhp += estimatedCostPhp;
      if (!isChecked) {
        remainingToBuyPhp += estimatedCostPhp;
      }
    }
  }

  return {
    missingByCategory,
    categorySubtotals,
    inPantryItems,
    totalNeededPhp,
    remainingToBuyPhp,
    totalMarketBudgetPhp,
  };
}

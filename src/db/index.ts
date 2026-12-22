import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteDishImageFile } from '../utils/customDishMedia';
import {
  Recipe,
  PantryCategory,
  PantryItem,
  CookingLogEntry,
  BasicsGuide,
  MealPlanEntry,
  MealSlot,
} from '../types';

// Bundled offline datasets
// @ts-ignore - json imports are supported
import recipesData from '../../assets/data/recipes.json';
// @ts-ignore
import basicsData from '../../assets/data/basics.json';

const STORAGE_KEYS = {
  BOOKMARKS: 'ulammate_bookmarks_v1',
  COOKING_HISTORY: 'ulammate_cooking_history_v1',
  PANTRY_ITEMS: 'ulammate_pantry_items_v1',
  CUSTOM_PANTRY_ITEMS: 'ulammate_custom_pantry_v1',
  CUSTOM_RECIPES: 'ulammate_custom_recipes_v1',
  USER_NAME: 'ulammate_user_name_v1',
  SCHEMA_VERSION: 'ulammate_schema_v1',
  MEAL_PLANS: 'ulammate_meal_plans_v1',
  PALENGKE_CHECKLIST: 'ulammate_palengke_checklist_v1',
  CUSTOM_PALENGKE_PRICES: 'ulammate_custom_palengke_prices_v1',
  ONBOARDING_PREFS: 'ulammate_onboarding_prefs_v1',
  THEME_MODE: 'ulammate_theme_mode_v1',
  HAS_COMPLETED_ONBOARDING: 'ulammate_has_completed_onboarding_v1',
};

// Common pantry staples default selected for convenient onboarding
export const DEFAULT_PANTRY_STAPLES = [
  'cooking_oil',
  'salt',
  'black_pepper',
  'garlic',
  'onion',
  'soy_sauce',
  'vinegar',
];

let sqliteDb: any = null;
let isInitialized = false;
let initPromise: Promise<void> | null = null;

type DbReadyListener = (ready: boolean) => void;
const dbReadyListeners = new Set<DbReadyListener>();

export function isDatabaseReady(): boolean {
  return isInitialized;
}

export function useDbReady(): boolean {
  const [ready, setReady] = useState<boolean>(isInitialized);

  useEffect(() => {
    if (isInitialized) {
      setReady(true);
      return;
    }

    let active = true;
    const listener: DbReadyListener = (val) => {
      if (active) setReady(val);
    };
    dbReadyListeners.add(listener);

    initDatabase().then(() => {
      if (active) setReady(true);
    });

    return () => {
      active = false;
      dbReadyListeners.delete(listener);
    };
  }, []);

  return ready;
}

function notifyDbReady(): void {
  dbReadyListeners.forEach((listener) => {
    try {
      listener(true);
    } catch (e) {
      console.warn('Error in dbReady listener:', e);
    }
  });
}

/**
 * Initializes database asynchronously.
 * On native, uses expo-sqlite async APIs with versioned migrations, indexes, and seeds recipes.
 * On web, falls back cleanly to AsyncStorage + in-memory store for 100% reliability.
 */
export async function initDatabase(): Promise<void> {
  if (isInitialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS !== 'web') {
      try {
        // Dynamic import to prevent bundler errors on web
        const SQLite = await import('expo-sqlite');
        sqliteDb = await SQLite.openDatabaseAsync('ulammate.db');

        // Create tables and indexes
        await sqliteDb.execAsync(`
          CREATE TABLE IF NOT EXISTS system_meta (
            key TEXT PRIMARY KEY,
            value TEXT
          );

          CREATE TABLE IF NOT EXISTS recipes (
            id TEXT PRIMARY KEY,
            title TEXT,
            subtitle TEXT,
            category TEXT,
            budgetTier TEXT,
            estimatedCostPhp INTEGER,
            prepTimeMins INTEGER,
            cookTimeMins INTEGER,
            totalTimeMins INTEGER,
            timeBucket TEXT,
            skillLevel TEXT,
            servings INTEGER,
            accentColor TEXT,
            iconName TEXT,
            whyItFits TEXT,
            dataJson TEXT
          );

          CREATE INDEX IF NOT EXISTS idx_recipes_category ON recipes (category);
          CREATE INDEX IF NOT EXISTS idx_recipes_prep_time ON recipes (prepTimeMins);
          CREATE INDEX IF NOT EXISTS idx_recipes_estimated_cost ON recipes (estimatedCostPhp);

          CREATE TABLE IF NOT EXISTS bookmarks (
            recipeId TEXT PRIMARY KEY,
            bookmarkedAt TEXT
          );

          CREATE TABLE IF NOT EXISTS cooking_history (
            id TEXT PRIMARY KEY,
            recipeId TEXT,
            recipeTitle TEXT,
            cookedAt TEXT,
            notes TEXT
          );

          CREATE TABLE IF NOT EXISTS pantry_user_items (
            itemId TEXT PRIMARY KEY,
            addedAt TEXT
          );

          CREATE TABLE IF NOT EXISTS meal_plans (
            day_index INTEGER NOT NULL,
            meal_slot TEXT NOT NULL,
            recipe_id TEXT NOT NULL,
            PRIMARY KEY (day_index, meal_slot)
          );

          CREATE TABLE IF NOT EXISTS palengke_checklist (
            item_key TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            amount TEXT,
            category TEXT NOT NULL,
            estimated_cost_php INTEGER DEFAULT 0,
            is_checked INTEGER DEFAULT 0
          );

          CREATE TABLE IF NOT EXISTS user_preferences (
            key TEXT PRIMARY KEY,
            value TEXT
          );

          CREATE TABLE IF NOT EXISTS custom_palengke_prices (
            item_key TEXT PRIMARY KEY,
            custom_price REAL NOT NULL,
            updated_at TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS user_recipes (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            subtitle TEXT,
            category TEXT,
            budgetTier TEXT,
            estimatedCostPhp INTEGER,
            prepTimeMins INTEGER,
            cookTimeMins INTEGER,
            totalTimeMins INTEGER,
            timeBucket TEXT,
            skillLevel TEXT,
            servings INTEGER,
            accentColor TEXT,
            iconName TEXT,
            image_uri TEXT,
            cover_preset TEXT,
            whyItFits TEXT,
            dataJson TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );

          CREATE INDEX IF NOT EXISTS idx_user_recipes_category ON user_recipes (category);
        `);

        // Versioned migration and seed check
        const versionRow = (await sqliteDb.getFirstAsync(
          'SELECT value FROM system_meta WHERE key = ?',
          ['schema_version']
        )) as { value: string } | null;

        const countRow = (await sqliteDb.getFirstAsync(
          'SELECT COUNT(*) as cnt FROM recipes'
        )) as { cnt: number } | null;

        if (!versionRow || versionRow.value !== '2.3' || !countRow || countRow.cnt === 0) {
          const recipes: Recipe[] = recipesData.recipes as unknown as Recipe[];
          await sqliteDb.withTransactionAsync(async () => {
            for (const r of recipes) {
              await sqliteDb.runAsync(
                `INSERT OR REPLACE INTO recipes (
                  id, title, subtitle, category, budgetTier, estimatedCostPhp,
                  prepTimeMins, cookTimeMins, totalTimeMins, timeBucket, skillLevel,
                  servings, accentColor, iconName, whyItFits, dataJson
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  r.id,
                  r.title ?? '',
                  r.subtitle ?? '',
                  r.category ?? '',
                  r.budgetTier ?? '₱',
                  r.estimatedCostPhp ?? 0,
                  r.prepTimeMins ?? 0,
                  r.cookTimeMins ?? 0,
                  r.totalTimeMins ?? 0,
                  r.timeBucket ?? '',
                  r.skillLevel ?? 'Beginner',
                  r.servings ?? 1,
                  r.accentColor ?? '',
                  r.iconName ?? '',
                  r.whyItFits ?? '',
                  JSON.stringify(r),
                ]
              );
            }

            await sqliteDb.runAsync(
              'INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)',
              ['schema_version', '2.3']
            );
          });
        }
      } catch (err) {
        console.warn('Native SQLite init encountered an issue, continuing with fallback:', err);
      }
    }

    isInitialized = true;
    notifyDbReady();
  })();

  return initPromise;
}

/**
 * Custom User-Logged Recipes (stored in SQLite `user_recipes` on native,
 * separate from built-in recipes so updates never wipe user dishes,
 * with AsyncStorage fallback for web).
 */
function normalizeCustomRecipe(recipe: Recipe): Recipe {
  const id = recipe.id.startsWith('custom-')
    ? recipe.id
    : `custom-${recipe.id.replace(/^custom_?/, '')}`;
  return {
    ...recipe,
    id,
    isCustom: true,
    imageUri: recipe.imageUri || undefined,
    coverPreset: recipe.coverPreset || 'adobo',
  };
}

export async function getCustomRecipes(): Promise<Recipe[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT dataJson, image_uri, cover_preset FROM user_recipes ORDER BY updated_at DESC'
      )) as { dataJson: string; image_uri: string | null; cover_preset: string | null }[];

      if (rows && rows.length > 0) {
        return rows.map((row) => {
          const parsed = JSON.parse(row.dataJson) as Recipe;
          return normalizeCustomRecipe({
            ...parsed,
            imageUri: row.image_uri ?? parsed.imageUri ?? undefined,
            coverPreset: row.cover_preset ?? parsed.coverPreset ?? 'adobo',
          });
        });
      }

      // One-time migration from legacy AsyncStorage custom recipes if table is empty
      const legacyJson = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_RECIPES);
      if (legacyJson) {
        const legacy = (JSON.parse(legacyJson) as Recipe[]).map(normalizeCustomRecipe);
        if (legacy.length > 0) {
          const now = new Date().toISOString();
          for (const r of legacy) {
            await sqliteDb.runAsync(
              `INSERT OR REPLACE INTO user_recipes (
                id, title, subtitle, category, budgetTier, estimatedCostPhp,
                prepTimeMins, cookTimeMins, totalTimeMins, timeBucket, skillLevel,
                servings, accentColor, iconName, image_uri, cover_preset,
                whyItFits, dataJson, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                r.id,
                r.title ?? '',
                r.subtitle ?? '',
                r.category ?? '',
                r.budgetTier ?? '₱',
                r.estimatedCostPhp ?? 0,
                r.prepTimeMins ?? 0,
                r.cookTimeMins ?? 0,
                r.totalTimeMins ?? 0,
                r.timeBucket ?? '30 mins',
                r.skillLevel ?? 'Beginner',
                r.servings ?? 1,
                r.accentColor ?? '#E05A2B',
                r.iconName ?? 'restaurant-outline',
                r.imageUri ?? null,
                r.coverPreset ?? 'adobo',
                r.whyItFits ?? '',
                JSON.stringify(r),
                now,
              ]
            );
          }
          return legacy;
        }
      }
      return [];
    } catch (e) {
      console.warn('SQLite getCustomRecipes fallback:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_RECIPES);
    return json ? (JSON.parse(json) as Recipe[]).map(normalizeCustomRecipe) : [];
  } catch {
    return [];
  }
}

export async function saveCustomRecipe(recipe: Recipe): Promise<void> {
  await initDatabase();
  const normalized = normalizeCustomRecipe(recipe);
  const existing = await getCustomRecipes();
  const previous = existing.find((r) => r.id === normalized.id);
  const updatedAt = new Date().toISOString();

  // Delete orphaned local image if replaced or removed
  if (
    previous?.imageUri &&
    previous.imageUri !== normalized.imageUri
  ) {
    await deleteDishImageFile(previous.imageUri);
  }

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        `INSERT OR REPLACE INTO user_recipes (
          id, title, subtitle, category, budgetTier, estimatedCostPhp,
          prepTimeMins, cookTimeMins, totalTimeMins, timeBucket, skillLevel,
          servings, accentColor, iconName, image_uri, cover_preset,
          whyItFits, dataJson, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normalized.id,
          normalized.title ?? '',
          normalized.subtitle ?? '',
          normalized.category ?? '',
          normalized.budgetTier ?? '₱',
          normalized.estimatedCostPhp ?? 0,
          normalized.prepTimeMins ?? 0,
          normalized.cookTimeMins ?? 0,
          normalized.totalTimeMins ?? 0,
          normalized.timeBucket ?? '30 mins',
          normalized.skillLevel ?? 'Beginner',
          normalized.servings ?? 1,
          normalized.accentColor ?? '#E05A2B',
          normalized.iconName ?? 'restaurant-outline',
          normalized.imageUri ?? null,
          normalized.coverPreset ?? 'adobo',
          normalized.whyItFits ?? '',
          JSON.stringify(normalized),
          updatedAt,
        ]
      );
    } catch (e) {
      console.warn('SQLite saveCustomRecipe fallback:', e);
    }
  }

  const filtered = existing.filter((r) => r.id !== normalized.id);
  await AsyncStorage.setItem(
    STORAGE_KEYS.CUSTOM_RECIPES,
    JSON.stringify([normalized, ...filtered])
  );
}

export async function deleteCustomRecipe(id: string): Promise<void> {
  await initDatabase();
  const existing = await getCustomRecipes();
  const target = existing.find((r) => r.id === id);

  if (target?.imageUri) {
    await deleteDishImageFile(target.imageUri);
  }

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync('DELETE FROM user_recipes WHERE id = ?', [id]);
      await sqliteDb.runAsync('DELETE FROM bookmarks WHERE recipeId = ?', [id]);
      await sqliteDb.runAsync('DELETE FROM meal_plans WHERE recipe_id = ?', [id]);
    } catch (e) {
      console.warn('SQLite deleteCustomRecipe fallback:', e);
    }
  }

  const filtered = existing.filter((r) => r.id !== id);
  await AsyncStorage.setItem(
    STORAGE_KEYS.CUSTOM_RECIPES,
    JSON.stringify(filtered)
  );
}

/**
 * Adds user-entered ingredient names to Custom Pantry Items (if not already
 * in the built-in catalog or custom list) and marks them selected in Pantry.
 */
export async function addCustomIngredientsToPantry(
  ingredientNames: string[]
): Promise<PantryItem[]> {
  const cleaned = ingredientNames
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
  if (cleaned.length === 0) return [];

  const catalog = getPantryCatalog();
  const builtInItems = catalog.flatMap((c) => c.items);
  const existingCustom = await getCustomPantryItems();
  const selectedIds = await getUserPantryItemIds();

  const nextCustom = [...existingCustom];
  const nextSelected = new Set(selectedIds);
  const addedItems: PantryItem[] = [];

  for (const name of cleaned) {
    const lower = name.toLowerCase();
    const builtInMatch = builtInItems.find(
      (item) => item.name.toLowerCase() === lower || item.id.toLowerCase() === lower
    );
    if (builtInMatch) {
      nextSelected.add(builtInMatch.id);
      continue;
    }

    const customMatch = nextCustom.find(
      (item) => item.name.toLowerCase() === lower
    );
    if (customMatch) {
      nextSelected.add(customMatch.id);
      continue;
    }

    const slug = lower.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const newItem: PantryItem = {
      id: `custom_${slug}_${Date.now().toString(36)}`,
      name,
      icon: 'nutrition-outline',
      unit: 'pcs',
      defaultAmount: '1',
      category: 'Aromatics & Staples',
      isCustom: true,
    };
    nextCustom.push(newItem);
    nextSelected.add(newItem.id);
    addedItems.push(newItem);
  }

  await saveCustomPantryItems(nextCustom);
  await saveUserPantryItemIds(Array.from(nextSelected));
  return addedItems;
}

export interface RecipeQueryFilters {
  budget?: string;
  time?: string;
  skill?: string;
  searchQuery?: string;
}

const isWildcardFilter = (val: string | undefined, anyLabel: string): boolean => {
  if (!val) return true;
  const normalized = val.trim().toLowerCase();
  return (
    normalized === '' ||
    normalized === 'all' ||
    normalized === anyLabel.toLowerCase()
  );
};

export function matchesRecipeFilters(
  r: Recipe,
  filters?: RecipeQueryFilters
): boolean {
  if (!filters) return true;

  const { budget, time, skill, searchQuery } = filters;

  if (!isWildcardFilter(budget, 'Any Budget')) {
    const tier = r.budgetTier ?? '';
    if (budget === 'Under ₱150' && tier !== '₱') return false;
    if (budget === '₱150 - ₱300' && tier !== '₱₱') return false;
    if (budget === '₱300+' && tier !== '₱₱₱') return false;
  }

  if (!isWildcardFilter(time, 'Any Time')) {
    const total = r.totalTimeMins ?? 0;
    const bucket = r.timeBucket ?? '';
    if (time === 'Under 20 mins' && !(total <= 20 || bucket === '15 mins')) {
      return false;
    }
    if (
      time === '25-35 mins' &&
      !((total > 20 && total <= 35) || bucket === '30 mins')
    ) {
      return false;
    }
    if (time === '45+ mins' && !(total > 35 || bucket === '45+ mins')) {
      return false;
    }
  }

  if (!isWildcardFilter(skill, 'Any Skill')) {
    const level = r.skillLevel ?? '';
    if (skill === 'Beginner' && !(level === 'Beginner' || level === 'Zero Experience')) {
      return false;
    }
    if (skill === 'Confident' && level !== 'Confident') {
      return false;
    }
  }

  const q = (searchQuery ?? '').trim().toLowerCase();
  if (q.length > 0) {
    const haystack = [
      r.title ?? '',
      r.subtitle ?? '',
      r.category ?? '',
      r.whyItFits ?? '',
      r.skillLevel ?? '',
      r.budgetTier ?? '',
      ...(r.ingredients ?? []).map((ing) => ing?.name ?? ''),
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

/**
 * Returns built-in + custom recipes matching the given filters.
 * Uses COALESCE-guarded SQLite queries on native and identical in-memory filtering on web/fallback.
 */
export async function queryRecipes(filters?: RecipeQueryFilters): Promise<Recipe[]> {
  await initDatabase();
  const custom = (await getCustomRecipes()).filter((r) =>
    matchesRecipeFilters(r, filters)
  );

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const whereClauses: string[] = [];
      const params: any[] = [];

      if (filters && !isWildcardFilter(filters.budget, 'Any Budget')) {
        if (filters.budget === 'Under ₱150') {
          whereClauses.push("COALESCE(budgetTier, '') = ?");
          params.push('₱');
        } else if (filters.budget === '₱150 - ₱300') {
          whereClauses.push("COALESCE(budgetTier, '') = ?");
          params.push('₱₱');
        } else if (filters.budget === '₱300+') {
          whereClauses.push("COALESCE(budgetTier, '') = ?");
          params.push('₱₱₱');
        }
      }

      if (filters && !isWildcardFilter(filters.time, 'Any Time')) {
        if (filters.time === 'Under 20 mins') {
          whereClauses.push(
            "(COALESCE(totalTimeMins, 0) <= 20 OR COALESCE(timeBucket, '') = '15 mins')"
          );
        } else if (filters.time === '25-35 mins') {
          whereClauses.push(
            "((COALESCE(totalTimeMins, 0) > 20 AND COALESCE(totalTimeMins, 0) <= 35) OR COALESCE(timeBucket, '') = '30 mins')"
          );
        } else if (filters.time === '45+ mins') {
          whereClauses.push(
            "(COALESCE(totalTimeMins, 0) > 35 OR COALESCE(timeBucket, '') = '45+ mins')"
          );
        }
      }

      if (filters && !isWildcardFilter(filters.skill, 'Any Skill')) {
        if (filters.skill === 'Beginner') {
          whereClauses.push(
            "COALESCE(skillLevel, '') IN ('Beginner', 'Zero Experience')"
          );
        } else if (filters.skill === 'Confident') {
          whereClauses.push("COALESCE(skillLevel, '') = 'Confident'");
        }
      }

      const sql =
        whereClauses.length > 0
          ? `SELECT dataJson FROM recipes WHERE ${whereClauses.join(' AND ')}`
          : 'SELECT dataJson FROM recipes';

      const rows = (await sqliteDb.getAllAsync(sql, params)) as {
        dataJson: string;
      }[];

      if (rows && rows.length > 0) {
        const builtIn = rows
          .map((r) => JSON.parse(r.dataJson) as Recipe)
          .filter((r) => matchesRecipeFilters(r, { searchQuery: filters?.searchQuery }));
        return [...custom, ...builtIn];
      }

      // If filters are active and SQLite legitimately matched 0 rows, verify table isn't empty
      if (whereClauses.length > 0) {
        const totalRow = (await sqliteDb.getFirstAsync(
          'SELECT COUNT(*) as cnt FROM recipes'
        )) as { cnt: number } | null;
        if (totalRow && totalRow.cnt > 0) {
          return custom;
        }
      }
    } catch (e) {
      console.warn('SQLite queryRecipes fallback:', e);
    }
  }

  const builtIn = (recipesData.recipes as unknown as Recipe[]).filter((r) =>
    matchesRecipeFilters(r, filters)
  );
  return [...custom, ...builtIn];
}

/**
 * Returns all built-in + custom user recipes
 */
export async function getAllRecipes(): Promise<Recipe[]> {
  return queryRecipes();
}

/**
 * Returns a recipe by its ID (checks custom recipes first, then built-in)
 */
export async function getRecipeById(id: string): Promise<Recipe | null> {
  await initDatabase();
  const custom = await getCustomRecipes();
  const customFound = custom.find((r) => r.id === id);
  if (customFound) return customFound;

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const row = (await sqliteDb.getFirstAsync(
        'SELECT dataJson FROM recipes WHERE id = ?',
        [id]
      )) as { dataJson: string } | null;
      if (row) {
        return JSON.parse(row.dataJson);
      }
    } catch (e) {
      console.warn('SQLite query single fallback:', e);
    }
  }

  const found = (recipesData.recipes as unknown as Recipe[]).find((r) => r.id === id);
  return found || null;
}

/**
 * Bookmarks management with real-time subscription
 */
type BookmarkListener = (ids: string[]) => void;
const bookmarkListeners = new Set<BookmarkListener>();

export function subscribeBookmarks(listener: BookmarkListener): () => void {
  bookmarkListeners.add(listener);
  return () => {
    bookmarkListeners.delete(listener);
  };
}

function notifyBookmarkListeners(ids: string[]) {
  bookmarkListeners.forEach((listener) => {
    try {
      listener(ids);
    } catch (e) {
      console.warn('Error in bookmark listener:', e);
    }
  });
}

export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    getBookmarkedRecipeIds().then((ids) => {
      if (active) setBookmarks(ids);
    });

    const unsub = subscribeBookmarks((ids) => {
      if (active) setBookmarks(ids);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const toggle = useCallback(async (recipeId: string) => {
    return await toggleBookmark(recipeId);
  }, []);

  return {
    bookmarks,
    isBookmarked: useCallback((id: string) => bookmarks.includes(id), [bookmarks]),
    toggleBookmark: toggle,
  };
}

export async function getBookmarkedRecipeIds(): Promise<string[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT recipeId FROM bookmarks'
      )) as { recipeId: string }[];
      return rows.map((r) => r.recipeId);
    } catch (e) {
      console.warn('SQLite bookmarks error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.BOOKMARKS);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function toggleBookmark(recipeId: string): Promise<boolean> {
  await initDatabase();
  const current = await getBookmarkedRecipeIds();
  const exists = current.includes(recipeId);
  const next = exists ? current.filter((id) => id !== recipeId) : [...current, recipeId];

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      if (exists) {
        await sqliteDb.runAsync('DELETE FROM bookmarks WHERE recipeId = ?', [recipeId]);
      } else {
        await sqliteDb.runAsync(
          'INSERT OR REPLACE INTO bookmarks (recipeId, bookmarkedAt) VALUES (?, ?)',
          [recipeId, new Date().toISOString()]
        );
      }
    } catch (e) {
      console.warn('SQLite toggle bookmark fallback:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(next));
  notifyBookmarkListeners(next);
  return !exists;
}

export async function isRecipeBookmarked(recipeId: string): Promise<boolean> {
  const bookmarks = await getBookmarkedRecipeIds();
  return bookmarks.includes(recipeId);
}

/**
 * Cooking history with real-time subscription
 */
type CookingHistoryListener = (entries: CookingLogEntry[]) => void;
const cookingHistoryListeners = new Set<CookingHistoryListener>();

export function subscribeCookingHistory(listener: CookingHistoryListener): () => void {
  cookingHistoryListeners.add(listener);
  return () => {
    cookingHistoryListeners.delete(listener);
  };
}

function notifyCookingHistoryListeners(entries: CookingLogEntry[]) {
  cookingHistoryListeners.forEach((listener) => {
    try {
      listener(entries);
    } catch (e) {
      console.warn('Error in cooking history listener:', e);
    }
  });
}

export async function getCookingHistory(): Promise<CookingLogEntry[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT id, recipeId, recipeTitle, cookedAt, notes FROM cooking_history ORDER BY cookedAt DESC'
      )) as CookingLogEntry[];
      return rows;
    } catch (e) {
      console.warn('SQLite cooking history error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.COOKING_HISTORY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function recordCookingLog(
  recipeId: string,
  recipeTitle: string,
  notes?: string
): Promise<void> {
  await initDatabase();
  const entry: CookingLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    recipeId,
    recipeTitle,
    cookedAt: new Date().toISOString(),
    notes,
  };

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        'INSERT INTO cooking_history (id, recipeId, recipeTitle, cookedAt, notes) VALUES (?, ?, ?, ?, ?)',
        [entry.id, entry.recipeId, entry.recipeTitle, entry.cookedAt, entry.notes || '']
      );
    } catch (e) {
      console.warn('SQLite insert log error:', e);
    }
  }

  const existing = await getCookingHistory();
  const updated = [entry, ...existing.filter((e) => e.id !== entry.id).slice(0, 49)];
  await AsyncStorage.setItem(STORAGE_KEYS.COOKING_HISTORY, JSON.stringify(updated));
  notifyCookingHistoryListeners(updated);
}

export async function clearCookingHistory(): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync('DELETE FROM cooking_history');
    } catch (e) {
      console.warn('SQLite clear cooking history error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.COOKING_HISTORY, JSON.stringify([]));
  notifyCookingHistoryListeners([]);
}

/**
 * User Profile (Name Onboarding)
 */
type UserNameListener = (name: string | null) => void;
const userNameListeners = new Set<UserNameListener>();
let cachedUserName: string | null = null;

export function getCachedUserName(): string | null {
  return cachedUserName;
}

export function subscribeUserName(listener: UserNameListener): () => void {
  userNameListeners.add(listener);
  return () => {
    userNameListeners.delete(listener);
  };
}

function notifyUserNameListeners(name: string | null): void {
  cachedUserName = name;
  userNameListeners.forEach((listener) => listener(name));
}

export async function getUserName(): Promise<string | null> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const row = (await sqliteDb.getFirstAsync(
        'SELECT value FROM system_meta WHERE key = ?',
        ['user_name']
      )) as { value: string } | null;
      if (row && row.value) {
        cachedUserName = row.value;
        return row.value;
      }
    } catch (e) {
      console.warn('SQLite get user name error:', e);
    }
  }

  try {
    const val = await AsyncStorage.getItem(STORAGE_KEYS.USER_NAME);
    cachedUserName = val || null;
    return cachedUserName;
  } catch {
    return null;
  }
}

export async function saveUserName(name: string): Promise<void> {
  await initDatabase();
  const trimmed = name.trim();
  notifyUserNameListeners(trimmed || null);

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        'INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)',
        ['user_name', trimmed]
      );
    } catch (e) {
      console.warn('SQLite save user name error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.USER_NAME, trimmed);
}

export async function getHasCompletedOnboarding(): Promise<boolean> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const row = (await sqliteDb.getFirstAsync(
        'SELECT value FROM system_meta WHERE key = ?',
        ['has_completed_onboarding']
      )) as { value: string } | null;
      if (row) {
        return row.value === 'true';
      }
    } catch (e) {
      console.warn('SQLite get hasCompletedOnboarding error:', e);
    }
  }

  try {
    const val = await AsyncStorage.getItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING);
    return val === 'true';
  } catch {
    return false;
  }
}

export async function setHasCompletedOnboarding(completed: boolean): Promise<void> {
  await initDatabase();
  const str = completed ? 'true' : 'false';

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        'INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)',
        ['has_completed_onboarding', str]
      );
    } catch (e) {
      console.warn('SQLite save hasCompletedOnboarding error:', e);
    }
  }

  try {
    await AsyncStorage.setItem(STORAGE_KEYS.HAS_COMPLETED_ONBOARDING, str);
  } catch {
    // ignore
  }
}

export type PersistedThemeMode = 'system' | 'light' | 'dark';

export async function getThemeMode(): Promise<PersistedThemeMode | null> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const row = (await sqliteDb.getFirstAsync(
        'SELECT value FROM user_preferences WHERE key = ?',
        ['theme_mode']
      )) as { value: string } | null;
      if (row?.value === 'system' || row?.value === 'light' || row?.value === 'dark') {
        return row.value;
      }
    } catch (e) {
      console.warn('SQLite get theme mode error:', e);
    }
  }

  try {
    const val = await AsyncStorage.getItem(STORAGE_KEYS.THEME_MODE);
    if (val === 'system' || val === 'light' || val === 'dark') {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveThemeMode(mode: PersistedThemeMode): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)',
        ['theme_mode', mode]
      );
    } catch (e) {
      console.warn('SQLite save theme mode error:', e);
    }
  }

  try {
    await AsyncStorage.setItem(STORAGE_KEYS.THEME_MODE, mode);
  } catch {
    // ignore storage errors
  }
}

/**
 * Custom Pantry Items (User-added ingredients)
 */
export async function getCustomPantryItems(): Promise<PantryItem[]> {
  await initDatabase();

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_PANTRY_ITEMS);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function saveCustomPantryItems(items: PantryItem[]): Promise<void> {
  await initDatabase();
  await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_PANTRY_ITEMS, JSON.stringify(items));
}

/**
 * User pantry items (persistent selected ingredients)
 */
export async function getUserPantryItemIds(): Promise<string[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT itemId FROM pantry_user_items'
      )) as { itemId: string }[];
      return rows ? rows.map((r) => r.itemId) : [];
    } catch (e) {
      console.warn('SQLite pantry items error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.PANTRY_ITEMS);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function saveUserPantryItemIds(itemIds: string[]): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const now = new Date().toISOString();
      await sqliteDb.withTransactionAsync(async () => {
        await sqliteDb.runAsync('DELETE FROM pantry_user_items');
        for (const id of itemIds) {
          await sqliteDb.runAsync(
            'INSERT INTO pantry_user_items (itemId, addedAt) VALUES (?, ?)',
            [id, now]
          );
        }
      });
    } catch (e) {
      console.warn('SQLite save pantry error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.PANTRY_ITEMS, JSON.stringify(itemIds));
}

/**
 * Weekly Meal & Baon Planner (meal_plans)
 */
export async function getMealPlans(): Promise<MealPlanEntry[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT day_index as dayIndex, meal_slot as mealSlot, recipe_id as recipeId FROM meal_plans'
      )) as MealPlanEntry[];
      return rows;
    } catch (e) {
      console.warn('SQLite getMealPlans error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.MEAL_PLANS);
    return json ? (JSON.parse(json) as MealPlanEntry[]) : [];
  } catch {
    return [];
  }
}

export async function setMealPlanSlot(
  dayIndex: number,
  mealSlot: MealSlot,
  recipeId: string | null
): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      if (!recipeId) {
        await sqliteDb.runAsync(
          'DELETE FROM meal_plans WHERE day_index = ? AND meal_slot = ?',
          [dayIndex, mealSlot]
        );
      } else {
        await sqliteDb.runAsync(
          'INSERT OR REPLACE INTO meal_plans (day_index, meal_slot, recipe_id) VALUES (?, ?, ?)',
          [dayIndex, mealSlot, recipeId]
        );
      }
    } catch (e) {
      console.warn('SQLite setMealPlanSlot error:', e);
    }
  }

  const current = await getMealPlans();
  const filtered = current.filter(
    (entry) => !(entry.dayIndex === dayIndex && entry.mealSlot === mealSlot)
  );
  const next = recipeId
    ? [...filtered, { dayIndex, mealSlot, recipeId }]
    : filtered;
  await AsyncStorage.setItem(STORAGE_KEYS.MEAL_PLANS, JSON.stringify(next));
}

export async function saveAllMealPlans(entries: MealPlanEntry[]): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.withTransactionAsync(async () => {
        await sqliteDb.runAsync('DELETE FROM meal_plans');
        for (const entry of entries) {
          await sqliteDb.runAsync(
            'INSERT OR REPLACE INTO meal_plans (day_index, meal_slot, recipe_id) VALUES (?, ?, ?)',
            [entry.dayIndex, entry.mealSlot, entry.recipeId]
          );
        }
      });
    } catch (e) {
      console.warn('SQLite saveAllMealPlans error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.MEAL_PLANS, JSON.stringify(entries));
}

export async function clearMealPlans(): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync('DELETE FROM meal_plans');
    } catch (e) {
      console.warn('SQLite clearMealPlans error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.MEAL_PLANS, JSON.stringify([]));
}

/**
 * Palengke Checklist persistence (palengke_checklist)
 */
export async function getPalengkeChecklistState(): Promise<Record<string, boolean>> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT item_key as itemKey, is_checked as isChecked FROM palengke_checklist'
      )) as { itemKey: string; isChecked: number }[];
      const map: Record<string, boolean> = {};
      for (const r of rows) {
        map[r.itemKey] = Boolean(r.isChecked);
      }
      return map;
    } catch (e) {
      console.warn('SQLite getPalengkeChecklistState error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.PALENGKE_CHECKLIST);
    return json ? (JSON.parse(json) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export async function setPalengkeItemChecked(
  itemKey: string,
  isChecked: boolean,
  meta?: {
    name: string;
    amount: string;
    category: string;
    estimatedCostPhp: number;
  }
): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        `INSERT OR REPLACE INTO palengke_checklist (item_key, name, amount, category, estimated_cost_php, is_checked)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          itemKey,
          meta?.name ?? itemKey,
          meta?.amount ?? '',
          meta?.category ?? 'Sari-Sari Staples',
          meta?.estimatedCostPhp ?? 0,
          isChecked ? 1 : 0,
        ]
      );
    } catch (e) {
      console.warn('SQLite setPalengkeItemChecked error:', e);
    }
  }

  const current = await getPalengkeChecklistState();
  current[itemKey] = isChecked;
  await AsyncStorage.setItem(STORAGE_KEYS.PALENGKE_CHECKLIST, JSON.stringify(current));
}

export async function clearPalengkeChecklist(): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync('DELETE FROM palengke_checklist');
    } catch (e) {
      console.warn('SQLite clearPalengkeChecklist error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.PALENGKE_CHECKLIST, JSON.stringify({}));
}

/**
 * Custom Local Palengke Prices persistence (custom_palengke_prices)
 */
export async function getCustomPalengkePrices(): Promise<Record<string, number>> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = (await sqliteDb.getAllAsync(
        'SELECT item_key as itemKey, custom_price as customPrice FROM custom_palengke_prices'
      )) as { itemKey: string; customPrice: number }[];
      const map: Record<string, number> = {};
      for (const r of rows) {
        if (typeof r.customPrice === 'number' && Number.isFinite(r.customPrice)) {
          map[r.itemKey] = r.customPrice;
        }
      }
      return map;
    } catch (e) {
      console.warn('SQLite getCustomPalengkePrices error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_PALENGKE_PRICES);
    return json ? (JSON.parse(json) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export async function setCustomPalengkePrice(
  itemKey: string,
  customPrice: number
): Promise<void> {
  await initDatabase();
  const normalizedPrice = Math.max(0, Math.round(customPrice * 100) / 100);
  const updatedAt = new Date().toISOString();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        `INSERT OR REPLACE INTO custom_palengke_prices (item_key, custom_price, updated_at)
         VALUES (?, ?, ?)`,
        [itemKey, normalizedPrice, updatedAt]
      );
    } catch (e) {
      console.warn('SQLite setCustomPalengkePrice error:', e);
    }
  }

  const current = await getCustomPalengkePrices();
  current[itemKey] = normalizedPrice;
  await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_PALENGKE_PRICES, JSON.stringify(current));
}

export async function resetCustomPalengkePrice(itemKey: string): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      await sqliteDb.runAsync(
        'DELETE FROM custom_palengke_prices WHERE item_key = ?',
        [itemKey]
      );
    } catch (e) {
      console.warn('SQLite resetCustomPalengkePrice error:', e);
    }
  }

  const current = await getCustomPalengkePrices();
  delete current[itemKey];
  await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_PALENGKE_PRICES, JSON.stringify(current));
}

/**
 * Saved Onboarding Preferences helper
 */
export async function getSavedOnboardingPrefs(): Promise<{
  kusinaVibes?: string[];
  skillLevel?: string;
  budgetTier?: 'tipid' | 'sulit' | 'handaan';
} | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_PREFS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Static catalogs
 */
export function getPantryCatalog(): PantryCategory[] {
  return recipesData.pantryCatalog as PantryCategory[];
}

export function getBasicsGuides(): BasicsGuide[] {
  return basicsData as BasicsGuide[];
}

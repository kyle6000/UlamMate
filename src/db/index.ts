import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Recipe, PantryCategory, PantryItem, CookingLogEntry, BasicsGuide } from '../types';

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

/**
 * Initializes database.
 * On native, uses expo-sqlite with versioned migrations and seeds 15 recipes.
 * On web, falls back cleanly to AsyncStorage + in-memory store for 100% reliability.
 */
export async function initDatabase(): Promise<void> {
  if (isInitialized) return;

  if (Platform.OS !== 'web') {
    try {
      // Dynamic import to prevent bundler errors on web
      const SQLite = await import('expo-sqlite');
      sqliteDb = SQLite.openDatabaseSync('ulammate.db');

      // Create tables
      sqliteDb.execSync(`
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
      `);

      // Versioned migration and seed check
      const versionRow = sqliteDb.getFirstSync(
        'SELECT value FROM system_meta WHERE key = ?',
        ['schema_version']
      ) as { value: string } | null;

      if (!versionRow || versionRow.value !== '2.1') {
        const recipes: Recipe[] = recipesData.recipes as unknown as Recipe[];
        const insertStmt = sqliteDb.prepareSync(`
          INSERT OR REPLACE INTO recipes (
            id, title, subtitle, category, budgetTier, estimatedCostPhp,
            prepTimeMins, cookTimeMins, totalTimeMins, timeBucket, skillLevel,
            servings, accentColor, iconName, whyItFits, dataJson
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const r of recipes) {
          insertStmt.executeSync([
            r.id,
            r.title,
            r.subtitle,
            r.category,
            r.budgetTier,
            r.estimatedCostPhp,
            r.prepTimeMins,
            r.cookTimeMins,
            r.totalTimeMins,
            r.timeBucket,
            r.skillLevel,
            r.servings,
            r.accentColor,
            r.iconName,
            r.whyItFits,
            JSON.stringify(r),
          ]);
        }
        insertStmt.finalizeSync();

        sqliteDb.runSync(
          'INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)',
          ['schema_version', '2.1']
        );
      }
    } catch (err) {
      console.warn('Native SQLite init encountered an issue, continuing with fallback:', err);
    }
  }

  // Ensure default pantry items exist in AsyncStorage on initial run
  try {
    const existingPantry = await AsyncStorage.getItem(STORAGE_KEYS.PANTRY_ITEMS);
    if (!existingPantry) {
      await AsyncStorage.setItem(
        STORAGE_KEYS.PANTRY_ITEMS,
        JSON.stringify(DEFAULT_PANTRY_STAPLES)
      );
    }
  } catch (e) {
    // ignore
  }

  isInitialized = true;
}

/**
 * Custom User-Logged Recipes (stored in AsyncStorage and merged into Decide)
 */
export async function getCustomRecipes(): Promise<Recipe[]> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_RECIPES);
    return json ? (JSON.parse(json) as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomRecipe(recipe: Recipe): Promise<void> {
  const existing = await getCustomRecipes();
  const filtered = existing.filter((r) => r.id !== recipe.id);
  await AsyncStorage.setItem(
    STORAGE_KEYS.CUSTOM_RECIPES,
    JSON.stringify([recipe, ...filtered])
  );
}

export async function deleteCustomRecipe(id: string): Promise<void> {
  const existing = await getCustomRecipes();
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

/**
 * Returns all built-in + custom user recipes
 */
export async function getAllRecipes(): Promise<Recipe[]> {
  await initDatabase();
  const custom = await getCustomRecipes();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = sqliteDb.getAllSync('SELECT dataJson FROM recipes') as { dataJson: string }[];
      if (rows && rows.length > 0) {
        const builtIn = rows.map((r) => JSON.parse(r.dataJson) as Recipe);
        return [...custom, ...builtIn];
      }
    } catch (e) {
      console.warn('SQLite query fallback:', e);
    }
  }

  return [...custom, ...(recipesData.recipes as unknown as Recipe[])];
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
      const row = sqliteDb.getFirstSync(
        'SELECT dataJson FROM recipes WHERE id = ?',
        [id]
      ) as { dataJson: string } | null;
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
      const rows = sqliteDb.getAllSync('SELECT recipeId FROM bookmarks') as { recipeId: string }[];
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
        sqliteDb.runSync('DELETE FROM bookmarks WHERE recipeId = ?', [recipeId]);
      } else {
        sqliteDb.runSync(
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
 * Cooking history
 */
export async function getCookingHistory(): Promise<CookingLogEntry[]> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const rows = sqliteDb.getAllSync(
        'SELECT id, recipeId, recipeTitle, cookedAt, notes FROM cooking_history ORDER BY cookedAt DESC'
      ) as CookingLogEntry[];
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
      sqliteDb.runSync(
        'INSERT INTO cooking_history (id, recipeId, recipeTitle, cookedAt, notes) VALUES (?, ?, ?, ?, ?)',
        [entry.id, entry.recipeId, entry.recipeTitle, entry.cookedAt, entry.notes || '']
      );
    } catch (e) {
      console.warn('SQLite insert log error:', e);
    }
  }

  const existing = await getCookingHistory();
  const updated = [entry, ...existing.slice(0, 49)];
  await AsyncStorage.setItem(STORAGE_KEYS.COOKING_HISTORY, JSON.stringify(updated));
}

export async function clearCookingHistory(): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      sqliteDb.runSync('DELETE FROM cooking_history');
    } catch (e) {
      console.warn('SQLite clear cooking history error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.COOKING_HISTORY, JSON.stringify([]));
}

/**
 * User Profile (Name Onboarding)
 */
export async function getUserName(): Promise<string | null> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      const row = sqliteDb.getFirstSync(
        'SELECT value FROM system_meta WHERE key = ?',
        ['user_name']
      ) as { value: string } | null;
      if (row && row.value) {
        return row.value;
      }
    } catch (e) {
      console.warn('SQLite get user name error:', e);
    }
  }

  try {
    const val = await AsyncStorage.getItem(STORAGE_KEYS.USER_NAME);
    return val || null;
  } catch {
    return null;
  }
}

export async function saveUserName(name: string): Promise<void> {
  await initDatabase();
  const trimmed = name.trim();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      sqliteDb.runSync(
        'INSERT OR REPLACE INTO system_meta (key, value) VALUES (?, ?)',
        ['user_name', trimmed]
      );
    } catch (e) {
      console.warn('SQLite save user name error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.USER_NAME, trimmed);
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
      const rows = sqliteDb.getAllSync('SELECT itemId FROM pantry_user_items') as { itemId: string }[];
      if (rows && rows.length > 0) {
        return rows.map((r) => r.itemId);
      }
    } catch (e) {
      console.warn('SQLite pantry items error:', e);
    }
  }

  try {
    const json = await AsyncStorage.getItem(STORAGE_KEYS.PANTRY_ITEMS);
    return json ? JSON.parse(json) : DEFAULT_PANTRY_STAPLES;
  } catch {
    return DEFAULT_PANTRY_STAPLES;
  }
}

export async function saveUserPantryItemIds(itemIds: string[]): Promise<void> {
  await initDatabase();

  if (sqliteDb && Platform.OS !== 'web') {
    try {
      sqliteDb.runSync('DELETE FROM pantry_user_items');
      const stmt = sqliteDb.prepareSync('INSERT INTO pantry_user_items (itemId, addedAt) VALUES (?, ?)');
      const now = new Date().toISOString();
      for (const id of itemIds) {
        stmt.executeSync([id, now]);
      }
      stmt.finalizeSync();
    } catch (e) {
      console.warn('SQLite save pantry error:', e);
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.PANTRY_ITEMS, JSON.stringify(itemIds));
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

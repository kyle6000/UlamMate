import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getAllRecipes } from '../db';
import { Recipe } from '../types';

export const MEAL_REMINDERS_CHANNEL_ID = 'meal-reminders';
const NOTIFICATION_ENABLED_KEY = 'ulammate_notifications_enabled_v1';

export interface MealScheduleSlot {
  id: 'almusal' | 'tanghalian' | 'hapunan';
  label: string;
  timeLabel: string;
  hour: number;
  minute: number;
  poolIds: string[];
  fallbackTitle: string;
  fallbackBody: string;
}

export const MEAL_SCHEDULE_SLOTS: MealScheduleSlot[] = [
  {
    id: 'almusal',
    label: 'Almusal Idea',
    timeLabel: '6:00 AM',
    hour: 6,
    minute: 0,
    poolIds: [
      'tortang-talong',
      'scrambled-egg-tomatoes',
      'ginisang-sardinas-egg',
      'corned-beef-guisado',
      'arroz-caldo',
      'tortang-giniling',
    ],
    fallbackTitle: 'Almusal Idea (6:00 AM): Tortang Talong',
    fallbackBody: 'Ready in 25 mins (~₱70). Tap to view ingredients & steps!',
  },
  {
    id: 'tanghalian',
    label: 'Tanghalian Idea',
    timeLabel: '12:00 PM',
    hour: 12,
    minute: 0,
    poolIds: [
      'chicken-tinola',
      'classic-chicken-adobo',
      'pork-sinigang',
      'pork-menudo',
      'chicken-afritada',
      'pork-bistek-tagalog',
      'ginisang-munggo',
      'pinakbet-tagalog',
    ],
    fallbackTitle: 'Tanghalian Idea (12:00 PM): Chicken Tinola',
    fallbackBody: 'Warm lunch pick • 35 mins (~₱230).',
  },
  {
    id: 'hapunan',
    label: 'Hapunan Idea',
    timeLabel: '6:00 PM',
    hour: 18,
    minute: 0,
    poolIds: [
      'adobong-pusit',
      'nilagang-baboy',
      'sinigang-bangus',
      'pork-humba',
      'pork-pochero',
      'sinampalukang-manok',
      'laing-bicol',
      'bistek-bangus',
    ],
    fallbackTitle: 'Hapunan Idea (6:00 PM): Classic Adobong Pusit',
    fallbackBody: 'Dinner pick • 22 mins (~₱230).',
  },
];

function pickRecipeForSlot(recipes: Recipe[], poolIds: string[]): Recipe | null {
  if (recipes.length === 0) return null;
  const pool = recipes.filter((r) => poolIds.includes(r.id));
  const candidates = pool.length > 0 ? pool : recipes;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function buildSlotNotificationContent(
  slot: MealScheduleSlot,
  recipe: Recipe | null
): { title: string; body: string; recipeId?: string } {
  if (!recipe) {
    return { title: slot.fallbackTitle, body: slot.fallbackBody };
  }

  const title = `${slot.label} (${slot.timeLabel}): ${recipe.title}`;
  if (slot.id === 'almusal') {
    return {
      title,
      body: `Ready in ${recipe.totalTimeMins} mins (~₱${recipe.estimatedCostPhp}). Tap to view ingredients & steps!`,
      recipeId: recipe.id,
    };
  }
  if (slot.id === 'tanghalian') {
    return {
      title,
      body: `Warm lunch pick • ${recipe.totalTimeMins} mins (~₱${recipe.estimatedCostPhp}).`,
      recipeId: recipe.id,
    };
  }
  return {
    title,
    body: `Dinner pick • ${recipe.totalTimeMins} mins (~₱${recipe.estimatedCostPhp}).`,
    recipeId: recipe.id,
  };
}

let handlerConfigured = false;

/**
 * Configures foreground notification behavior so alerts, banners, and sounds
 * appear even while UlamMate is open.
 */
export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Creates the high-importance Android notification channel for meal reminders.
 */
export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(MEAL_REMINDERS_CHANNEL_ID, {
    name: 'UlamMeal Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#E05A2B',
  });
}

export async function getSavedNotificationsEnabled(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(NOTIFICATION_ENABLED_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

export async function setSavedNotificationsEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIFICATION_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Cancels existing scheduled reminders and schedules recurring daily dish-specific
 * notifications for Almusal (6:00 AM), Tanghalian (12:00 PM), and Hapunan (6:00 PM).
 */
export async function scheduleDailyMealReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureAndroidNotificationChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  let recipes: Recipe[] = [];
  try {
    recipes = await getAllRecipes();
  } catch {
    recipes = [];
  }

  for (const slot of MEAL_SCHEDULE_SLOTS) {
    const recipe = pickRecipeForSlot(recipes, slot.poolIds);
    const { title, body, recipeId } = buildSlotNotificationContent(slot, recipe);
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: { mealSlot: slot.id, ...(recipeId ? { recipeId } : {}) },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: slot.hour,
        minute: slot.minute,
        ...(Platform.OS === 'android' ? { channelId: MEAL_REMINDERS_CHANNEL_ID } : {}),
      },
    });
  }
}

/**
 * Fires an immediate local notification (trigger: null).
 */
export async function sendImmediateNotification(
  title: string,
  body: string
): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureAndroidNotificationChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
    },
    trigger: null,
  });
}

export interface EnableNotificationsResult {
  granted: boolean;
  reason?: 'denied' | 'web';
}

/**
 * Requests OS notification permission, creates the Android channel, persists
 * the preference, fires a confirmation notification, and schedules daily dish reminders.
 */
export async function enableMealNotifications(): Promise<EnableNotificationsResult> {
  if (Platform.OS === 'web') {
    await setSavedNotificationsEnabled(false);
    return { granted: false, reason: 'web' };
  }

  await ensureAndroidNotificationChannel();
  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;

  if (finalStatus !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }

  if (finalStatus !== 'granted') {
    await setSavedNotificationsEnabled(false);
    return { granted: false, reason: 'denied' };
  }

  await setSavedNotificationsEnabled(true);
  await sendImmediateNotification(
    'UlamMate Notifications Active! 🍲',
    "We'll send dish picks at 6:00 AM (Almusal), 12:00 PM (Tanghalian), and 6:00 PM (Hapunan)."
  );
  await scheduleDailyMealReminders();

  return { granted: true };
}

/**
 * Cancels all scheduled meal reminders and persists the disabled state.
 */
export async function disableMealNotifications(): Promise<void> {
  if (Platform.OS !== 'web') {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // ignore
    }
  }
  await setSavedNotificationsEnabled(false);
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const MEAL_REMINDERS_CHANNEL_ID = 'meal-reminders';
const NOTIFICATION_ENABLED_KEY = 'ulammate_notifications_enabled_v1';

export interface MealScheduleSlot {
  id: string;
  title: string;
  body: string;
  hour: number;
  minute: number;
}

export const MEAL_SCHEDULE_SLOTS: MealScheduleSlot[] = [
  {
    id: 'almusal',
    title: 'Almusal Time! 🌅',
    body: 'Start your morning right—tap UlamMate for quick Filipino breakfast ideas.',
    hour: 7,
    minute: 0,
  },
  {
    id: 'tanghalian',
    title: 'Anong Ulam for Tanghalian? ☀️',
    body: 'Lunch is coming up! Let UlamMate pick a sulit dish from your pantry.',
    hour: 11,
    minute: 30,
  },
  {
    id: 'merienda',
    title: 'Merienda Break! 🥟',
    body: 'Craving something warm or savory? Check UlamMate for quick afternoon bites.',
    hour: 15,
    minute: 30,
  },
  {
    id: 'hapunan',
    title: 'Hapunan Prep Time 🌙',
    body: 'Time to plan dinner! Open UlamMate for comforting lutong bahay picks.',
    hour: 18,
    minute: 30,
  },
];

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
 * Cancels existing scheduled reminders and schedules recurring daily meal
 * notifications for Almusal (7:00 AM), Tanghalian (11:30 AM), Merienda (3:30 PM),
 * and Hapunan (6:30 PM).
 */
export async function scheduleDailyMealReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureAndroidNotificationChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  for (const slot of MEAL_SCHEDULE_SLOTS) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: slot.title,
        body: slot.body,
        sound: 'default',
        data: { mealSlot: slot.id },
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
 * the preference, fires a confirmation notification, and schedules daily meal reminders.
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
    "We'll remind you before Almusal, Tanghalian, Merienda, and Hapunan."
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

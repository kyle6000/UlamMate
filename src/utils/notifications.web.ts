import AsyncStorage from '@react-native-async-storage/async-storage';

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

export function configureNotificationHandler(): void {
  // No-op on web
}

export async function ensureAndroidNotificationChannel(): Promise<void> {
  // No-op on web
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

export async function scheduleDailyMealReminders(): Promise<void> {
  // No-op on web
}

export async function sendImmediateNotification(
  _title: string,
  _body: string
): Promise<void> {
  // No-op on web
}

export interface EnableNotificationsResult {
  granted: boolean;
  reason?: 'denied' | 'web';
}

export async function enableMealNotifications(): Promise<EnableNotificationsResult> {
  await setSavedNotificationsEnabled(false);
  return { granted: false, reason: 'web' };
}

export async function disableMealNotifications(): Promise<void> {
  await setSavedNotificationsEnabled(false);
}

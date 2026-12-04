import AsyncStorage from '@react-native-async-storage/async-storage';

export const MEAL_REMINDERS_CHANNEL_ID = 'meal-reminders';
const NOTIFICATION_ENABLED_KEY = 'ulammate_notifications_enabled_v1';

export interface MealScheduleSlot {
  id: 'almusal' | 'tanghalian' | 'hapunan';
  label: string;
  timeLabel: string;
  hour: number;
  minute: number;
}

export const MEAL_SCHEDULE_SLOTS: MealScheduleSlot[] = [
  {
    id: 'almusal',
    label: 'Almusal Idea',
    timeLabel: '6:00 AM',
    hour: 6,
    minute: 0,
  },
  {
    id: 'tanghalian',
    label: 'Tanghalian Idea',
    timeLabel: '12:00 PM',
    hour: 12,
    minute: 0,
  },
  {
    id: 'hapunan',
    label: 'Hapunan Idea',
    timeLabel: '6:00 PM',
    hour: 18,
    minute: 0,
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

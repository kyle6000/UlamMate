import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { Recipe } from '../types';
import { getCustomRecipes, saveCustomRecipe } from '../db';

const BACKUP_META_KEYS = {
  LAST_AT: 'ulammate_last_backup_at_v1',
  LAST_COUNT: 'ulammate_last_backup_dish_count_v1',
};

const CUSTOM_DISH_DIR = `${FileSystem.documentDirectory ?? ''}custom-dishes/`;

export interface BackupDishRecord extends Recipe {
  imageBase64?: string | null;
  imageExtension?: string;
}

export interface BackupPayload {
  app: 'UlamMate';
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  includesPhotos: boolean;
  dishCount: number;
  dishes: BackupDishRecord[];
}

export interface BackupMeta {
  lastBackupAt: string | null;
  lastBackupDishCount: number;
}

export interface BackupImportPreview {
  exportedAt: string;
  appVersion: string;
  totalFound: number;
  withPhotosCount: number;
  existingCount: number;
  newCount: number;
  dishes: BackupDishRecord[];
}

export type ImportMode = 'add_new' | 'overwrite';

function formatBackupDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBackupFilename(date = new Date()): string {
  return `ulammate-my-dishes-${formatBackupDate(date)}.json`;
}

function getExtensionFromUri(uri?: string | null): string {
  if (!uri) return 'jpg';
  const clean = uri.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot === -1) return 'jpg';
  const ext = clean.slice(lastDot + 1).toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'jpg';
}

export async function getBackupMeta(): Promise<BackupMeta> {
  try {
    const [lastBackupAt, rawCount] = await Promise.all([
      AsyncStorage.getItem(BACKUP_META_KEYS.LAST_AT),
      AsyncStorage.getItem(BACKUP_META_KEYS.LAST_COUNT),
    ]);
    return {
      lastBackupAt: lastBackupAt || null,
      lastBackupDishCount: rawCount ? Number.parseInt(rawCount, 10) || 0 : 0,
    };
  } catch {
    return { lastBackupAt: null, lastBackupDishCount: 0 };
  }
}

async function recordBackupMeta(dishCount: number): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.setItem(BACKUP_META_KEYS.LAST_AT, new Date().toISOString()),
      AsyncStorage.setItem(BACKUP_META_KEYS.LAST_COUNT, String(dishCount)),
    ]);
  } catch {
    // non-fatal
  }
}

export async function buildBackupPayload(includePhotos: boolean): Promise<{
  payload: BackupPayload;
  filename: string;
  json: string;
}> {
  const customDishes = await getCustomRecipes();
  const dishes: BackupDishRecord[] = [];

  for (const dish of customDishes) {
    let imageBase64: string | null = null;
    let imageExtension = getExtensionFromUri(dish.imageUri);

    if (includePhotos && dish.imageUri && Platform.OS !== 'web') {
      try {
        const info = await FileSystem.getInfoAsync(dish.imageUri);
        if (info.exists) {
          imageBase64 = await FileSystem.readAsStringAsync(dish.imageUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
        }
      } catch {
        imageBase64 = null;
      }
    } else if (includePhotos && dish.imageUri && Platform.OS === 'web') {
      if (dish.imageUri.startsWith('data:image/')) {
        const match = dish.imageUri.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (match) {
          imageExtension = match[1] === 'jpeg' ? 'jpg' : match[1];
          imageBase64 = match[2];
        }
      }
    }

    dishes.push({
      ...dish,
      imageBase64,
      imageExtension,
    });
  }

  const payload: BackupPayload = {
    app: 'UlamMate',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appVersion: Constants.expoConfig?.version ?? '1.2.0',
    includesPhotos: includePhotos,
    dishCount: dishes.length,
    dishes,
  };

  return {
    payload,
    filename: getBackupFilename(),
    json: JSON.stringify(payload, null, 2),
  };
}

function triggerWebDownload(filename: string, content: string): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function saveBackupToPhone(includePhotos: boolean): Promise<{
  saved: boolean;
  cancelled?: boolean;
  filename?: string;
  dishCount?: number;
}> {
  const { payload, filename, json } = await buildBackupPayload(includePhotos);
  if (payload.dishCount === 0) {
    return { saved: false, dishCount: 0 };
  }

  if (Platform.OS === 'web') {
    const ok = triggerWebDownload(filename, json);
    if (ok) await recordBackupMeta(payload.dishCount);
    return { saved: ok, filename, dishCount: payload.dishCount };
  }

  if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
    const perm =
      await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!perm.granted) {
      return { saved: false, cancelled: true };
    }
    const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
      perm.directoryUri,
      filename.replace(/\.json$/, ''),
      'application/json'
    );
    await FileSystem.writeAsStringAsync(fileUri, json, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    await recordBackupMeta(payload.dishCount);
    return { saved: true, filename, dishCount: payload.dishCount };
  }

  // iOS fallback: share sheet lets user "Save to Files"
  const result = await shareBackupCopy(includePhotos);
  return {
    saved: result.shared,
    filename: result.filename,
    dishCount: result.dishCount,
  };
}

export async function shareBackupCopy(includePhotos: boolean): Promise<{
  shared: boolean;
  filename?: string;
  dishCount?: number;
}> {
  const { payload, filename, json } = await buildBackupPayload(includePhotos);
  if (payload.dishCount === 0) {
    return { shared: false, dishCount: 0 };
  }

  if (Platform.OS === 'web') {
    const ok = triggerWebDownload(filename, json);
    if (ok) await recordBackupMeta(payload.dishCount);
    return { shared: ok, filename, dishCount: payload.dishCount };
  }

  const cacheUri = `${FileSystem.cacheDirectory ?? ''}${filename}`;
  await FileSystem.writeAsStringAsync(cacheUri, json, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { shared: false };
  }

  await Sharing.shareAsync(cacheUri, {
    mimeType: 'application/json',
    dialogTitle: 'Share UlamMate Backup',
    UTI: 'public.json',
  });
  await recordBackupMeta(payload.dishCount);
  return { shared: true, filename, dishCount: payload.dishCount };
}

export async function pickBackupFile(): Promise<
  | { cancelled: true }
  | { cancelled: false; error: string }
  | { cancelled: false; rawJson: string; fileName: string }
> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (res.canceled || !res.assets?.[0]) {
    return { cancelled: true };
  }

  const asset = res.assets[0];
  try {
    let rawJson = '';
    if (Platform.OS === 'web') {
      if (asset.file) {
        rawJson = await asset.file.text();
      } else {
        const response = await fetch(asset.uri);
        rawJson = await response.text();
      }
    } else {
      rawJson = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    }
    return {
      cancelled: false,
      rawJson,
      fileName: asset.name || 'backup.json',
    };
  } catch {
    return {
      cancelled: false,
      error: 'Could not read the selected file. Please make sure it is a valid UlamMate JSON backup.',
    };
  }
}

export function parseAndValidateBackup(
  rawJson: string,
  existingIds: Set<string>
):
  | { ok: true; preview: BackupImportPreview }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'This file is not valid JSON. Please select an unmodified UlamMate backup file.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Invalid backup file format.' };
  }

  const obj = parsed as Partial<BackupPayload>;
  if (obj.app !== 'UlamMate') {
    return {
      ok: false,
      error: 'This file does not appear to be an UlamMate backup.',
    };
  }
  if (obj.schemaVersion !== 1) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(obj.schemaVersion)}).`,
    };
  }
  if (!Array.isArray(obj.dishes)) {
    return { ok: false, error: 'Backup file is missing the dishes list.' };
  }

  const validDishes: BackupDishRecord[] = [];
  for (const item of obj.dishes) {
    if (
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      item.id.trim().length > 0 &&
      typeof item.title === 'string' &&
      item.title.trim().length > 0 &&
      Array.isArray(item.ingredients)
    ) {
      validDishes.push(item as BackupDishRecord);
    }
  }

  if (validDishes.length === 0 && obj.dishes.length > 0) {
    return {
      ok: false,
      error: 'No valid dishes could be read from this backup file.',
    };
  }

  let withPhotosCount = 0;
  let existingCount = 0;
  for (const dish of validDishes) {
    if (typeof dish.imageBase64 === 'string' && dish.imageBase64.length > 0) {
      withPhotosCount++;
    }
    const normalizedId = dish.id.startsWith('custom-')
      ? dish.id
      : `custom-${dish.id.replace(/^custom_?/, '')}`;
    if (existingIds.has(normalizedId)) {
      existingCount++;
    }
  }

  return {
    ok: true,
    preview: {
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
      totalFound: validDishes.length,
      withPhotosCount,
      existingCount,
      newCount: validDishes.length - existingCount,
      dishes: validDishes,
    },
  };
}

export async function restoreBackupDishes(
  preview: BackupImportPreview,
  mode: ImportMode
): Promise<{
  restoredCount: number;
  skippedCount: number;
  photosRestored: number;
}> {
  const existing = await getCustomRecipes();
  const existingIds = new Set(existing.map((r) => r.id));

  let restoredCount = 0;
  let skippedCount = 0;
  let photosRestored = 0;

  if (Platform.OS !== 'web' && FileSystem.documentDirectory) {
    await FileSystem.makeDirectoryAsync(CUSTOM_DISH_DIR, { intermediates: true });
  }

  for (const rawDish of preview.dishes) {
    const normalizedId = rawDish.id.startsWith('custom-')
      ? rawDish.id
      : `custom-${rawDish.id.replace(/^custom_?/, '')}`;

    if (mode === 'add_new' && existingIds.has(normalizedId)) {
      skippedCount++;
      continue;
    }

    // Never trust old file:// paths from backup
    let nextImageUri: string | undefined;
    if (typeof rawDish.imageBase64 === 'string' && rawDish.imageBase64.length > 0) {
      const ext =
        rawDish.imageExtension && ['jpg', 'png', 'webp'].includes(rawDish.imageExtension)
          ? rawDish.imageExtension
          : 'jpg';
      if (Platform.OS === 'web') {
        nextImageUri = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${rawDish.imageBase64}`;
        photosRestored++;
      } else if (FileSystem.documentDirectory) {
        try {
          const filename = `dish_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const destUri = `${CUSTOM_DISH_DIR}${filename}`;
          await FileSystem.writeAsStringAsync(destUri, rawDish.imageBase64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          nextImageUri = destUri;
          photosRestored++;
        } catch {
          // Fall back to cover_preset if image write fails
          nextImageUri = undefined;
        }
      }
    }

    // Strip backup-only fields before persisting
    const { imageBase64: _b64, imageExtension: _ext, ...recipeFields } = rawDish;
    const recipe: Recipe = {
      ...recipeFields,
      id: normalizedId,
      isCustom: true,
      imageUri: nextImageUri,
      coverPreset: recipeFields.coverPreset || 'adobo',
      steps:
        Array.isArray(recipeFields.steps) && recipeFields.steps.length > 0
          ? recipeFields.steps
          : [
              {
                stepNumber: 1,
                instruction: `Prepare your ingredients and cook ${recipeFields.title} to taste.`,
                heatLevel: 'Medium',
                sensoryCue: 'Aromatic and seasoned to taste.',
                timerSeconds: 0,
              },
            ],
      troubleshooting: Array.isArray(recipeFields.troubleshooting)
        ? recipeFields.troubleshooting
        : [],
    };

    await saveCustomRecipe(recipe);
    restoredCount++;
  }

  return { restoredCount, skippedCount, photosRestored };
}

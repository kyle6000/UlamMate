import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

const CUSTOM_DISH_DIR = `${FileSystem.documentDirectory ?? ''}custom-dishes/`;

function isManagedLocalUri(uri?: string | null): uri is string {
  if (!uri || Platform.OS === 'web') return false;
  return Boolean(CUSTOM_DISH_DIR && uri.startsWith(CUSTOM_DISH_DIR));
}

function getExtensionFromUri(uri: string): string {
  const clean = uri.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot === -1) return 'jpg';
  const ext = clean.slice(lastDot + 1).toLowerCase();
  if (['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'jpg';
}

/**
 * Copies a selected photo from the OS cache/temp URI into UlamMate's permanent
 * document directory so it remains available offline across app restarts.
 * On web, returns the URI as-is (data URI or blob URL).
 */
export async function persistDishImage(sourceUri: string): Promise<string> {
  if (!sourceUri) return sourceUri;
  if (Platform.OS === 'web' || !FileSystem.documentDirectory) {
    return sourceUri;
  }
  if (isManagedLocalUri(sourceUri)) {
    return sourceUri;
  }

  await FileSystem.makeDirectoryAsync(CUSTOM_DISH_DIR, { intermediates: true });
  const ext = getExtensionFromUri(sourceUri);
  const filename = `dish_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const destinationUri = `${CUSTOM_DISH_DIR}${filename}`;

  await FileSystem.copyAsync({
    from: sourceUri,
    to: destinationUri,
  });

  return destinationUri;
}

/**
 * Deletes a previously persisted custom dish image file if it lives inside our
 * managed custom-dishes directory. Safe no-op for missing files or web URIs.
 */
export async function deleteDishImageFile(uri?: string | null): Promise<void> {
  if (!isManagedLocalUri(uri)) return;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch (err) {
    console.warn('Failed to delete orphaned custom dish image:', err);
  }
}

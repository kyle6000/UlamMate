import * as Speech from 'expo-speech';

export interface SpeakCallbacks {
  onDone?: () => void;
  onError?: () => void;
}

const DEFAULT_MAX_TTS_LENGTH = 3500;

function getSafeMaxLength(): number {
  try {
    const nativeMax = Speech.maxSpeechInputLength;
    if (typeof nativeMax === 'number' && nativeMax > 0) {
      return Math.min(DEFAULT_MAX_TTS_LENGTH, nativeMax);
    }
  } catch {
    // ignore
  }
  return DEFAULT_MAX_TTS_LENGTH;
}

export async function stopSpeaking(): Promise<void> {
  try {
    if (!Speech || typeof Speech.stop !== 'function') return;
    if (typeof Speech.isSpeakingAsync === 'function') {
      const speaking = await Speech.isSpeakingAsync();
      if (!speaking) return;
    }
    await Promise.resolve(Speech.stop());
  } catch {
    // Ignore native TTS stop errors
  }
}

export async function speakText(
  text: string,
  callbacks?: SpeakCallbacks
): Promise<boolean> {
  const cleaned = text.trim();
  if (!cleaned) {
    callbacks?.onDone?.();
    return false;
  }

  const maxLen = getSafeMaxLength();
  const safeText =
    cleaned.length > maxLen
      ? `${cleaned.slice(0, Math.max(100, maxLen - 3))}...`
      : cleaned;

  try {
    if (!Speech || typeof Speech.speak !== 'function') {
      callbacks?.onError?.();
      return false;
    }

    await stopSpeaking();

    Speech.speak(safeText, {
      language: 'en-US',
      rate: 0.95,
      pitch: 1.0,
      onDone: () => callbacks?.onDone?.(),
      onStopped: () => callbacks?.onDone?.(),
      onError: () => callbacks?.onError?.(),
    });
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}

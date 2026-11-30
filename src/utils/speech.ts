import * as Speech from 'expo-speech';

export interface SpeakCallbacks {
  onDone?: () => void;
  onError?: () => void;
}

const MAX_TTS_LENGTH = 3500;

export async function stopSpeaking(): Promise<void> {
  try {
    if (Speech && typeof Speech.stop === 'function') {
      await Promise.resolve(Speech.stop());
    }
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

  const safeText =
    cleaned.length > MAX_TTS_LENGTH
      ? `${cleaned.slice(0, MAX_TTS_LENGTH)}...`
      : cleaned;

  try {
    if (!Speech || typeof Speech.speak !== 'function') {
      callbacks?.onError?.();
      return false;
    }

    await stopSpeaking();

    Speech.speak(safeText, {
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

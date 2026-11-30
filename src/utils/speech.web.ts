export interface SpeakCallbacks {
  onDone?: () => void;
  onError?: () => void;
}

export async function stopSpeaking(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore web speech synthesis errors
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

  try {
    if (
      typeof window === 'undefined' ||
      !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      callbacks?.onError?.();
      return false;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    utterance.onend = () => callbacks?.onDone?.();
    utterance.onerror = () => callbacks?.onError?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}

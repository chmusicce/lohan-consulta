export function pickBestPortugueseVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return undefined;
  }
  const voices = window.speechSynthesis.getVoices();
  const ptVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
  const brVoices = ptVoices.filter((v) => v.lang.toLowerCase().includes('br'));
  const pool = brVoices.length > 0 ? brVoices : ptVoices;

  const preferredNames = [
    'google português',
    'francisca',
    'luciana',
    'maria',
    'camila',
    'leticia',
    'vitoria',
    'fernanda',
  ];

  for (const name of preferredNames) {
    const match = pool.find((v) => v.name.toLowerCase().includes(name));
    if (match) return match;
  }

  return pool[0];
}

export function speakPortuguese(text: string, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    const ptVoice = pickBestPortugueseVoice();
    if (ptVoice) {
      utterance.voice = ptVoice;
    }

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

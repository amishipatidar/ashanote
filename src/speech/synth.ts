/**
 * Spoken replies via the browser SpeechSynthesis API.
 * Voice availability depends on the device/browser (third-party dependency).
 * If no voice exists or the browser speech queue stalls, we resolve quickly and show the text.
 */
export interface Synth {
  speak(text: string, bcp47: string): Promise<void>;
  cancel(): void;
  hasVoice(bcp47: string): boolean;
}

function getVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices();
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    getVoices();
  };
}

function pickVoice(bcp47: string): SpeechSynthesisVoice | null {
  const voices = getVoices();
  if (!voices.length) return null;
  const want = bcp47.toLowerCase();
  const base = want.split('-')[0];
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  const exact = voices.filter((v) => norm(v) === want);
  const loose = voices.filter((v) => norm(v).startsWith(base));
  const pool = exact.length ? exact : loose;
  return pool.find((v) => /google/i.test(v.name)) ?? pool[0] ?? null;
}

/** Strip punctuation/symbols that some TTS voices read aloud as "comma" or "question mark". */
function cleanForSpeech(text: string): string {
  return text
    .replace(/[“”"'()[\]{}]/g, '')
    .replace(/[।॥?!.,;:—–-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class BrowserSynth implements Synth {
  constructor(private muted = false) {}

  hasVoice(bcp47: string): boolean {
    return pickVoice(bcp47) !== null;
  }

  speak(text: string, bcp47: string): Promise<void> {
    const ss = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    const cleaned = cleanForSpeech(text);
    const voice = pickVoice(bcp47);
    if (!ss || this.muted || !cleaned || !voice) {
      return new Promise((r) => setTimeout(r, Math.min(2500, 800 + text.length * 20)));
    }
    return new Promise((resolve) => {
      const startSpeak = () => {
        ss.resume();
        const u = new SpeechSynthesisUtterance(cleaned);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 0.98;
        let done = false;
        let started = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(guard);
          clearTimeout(startGuard);
          resolve();
        };
        const guard = setTimeout(finish, 2500 + cleaned.length * 110);
        // If Chrome/OS TTS fails to start within 1.2s, don't freeze the UI on SPEAKING...
        const startGuard = setTimeout(() => {
          if (!started) finish();
        }, 1200);
        u.onstart = () => {
          started = true;
        };
        u.onend = finish;
        u.onerror = finish;
        ss.speak(u);
      };

      if (ss.speaking || ss.pending) {
        ss.cancel();
        setTimeout(startSpeak, 60);
      } else {
        startSpeak();
      }
    });
  }

  cancel(): void {
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }
}

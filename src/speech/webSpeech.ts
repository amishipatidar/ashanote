/**
 * Live speech recognition via the browser Web Speech API.
 *
 * THIRD-PARTY DEPENDENCY: in Chrome, audio is sent to Google's speech service and
 * requires an internet connection. Results are not deterministic.
 */
import type { ListenOptions, ListenResult, Recognizer } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type SR = any;

function getCtor(): (new () => SR) | null {
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isLiveSpeechSupported(): boolean {
  return typeof window !== 'undefined' && getCtor() !== null;
}

export async function isBraveBrowser(): Promise<boolean> {
  try {
    const b = (navigator as any)?.brave;
    return Boolean(b && (await b.isBrave()));
  } catch {
    return false;
  }
}

export class WebSpeechRecognizer implements Recognizer {
  readonly kind = 'live' as const;
  private rec: SR | null = null;
  private finish: ((r: ListenResult) => void) | null = null;

  listen(opts: ListenOptions): Promise<ListenResult> {
    const Ctor = getCtor();
    if (!Ctor) return Promise.resolve({ status: 'unsupported', transcript: '', confidence: -1 });

    return new Promise((resolve) => {
      const rec: SR = new Ctor();
      this.rec = rec;
      rec.lang = opts.lang;
      rec.continuous = opts.continuous;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let finals = '';
      let interim = '';
      const confs: number[] = [];
      let status: ListenResult['status'] = 'ok';
      let silenceTimer: ReturnType<typeof setTimeout> | null = null;
      let settled = false;

      const maxTimer = setTimeout(() => rec.stop(), opts.maxMs);
      // If nothing at all is heard for 8s, stop.
      silenceTimer = setTimeout(() => rec.stop(), 8000);

      const done = (r: ListenResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(maxTimer);
        if (silenceTimer) clearTimeout(silenceTimer);
        this.rec = null;
        this.finish = null;
        resolve(r);
      };
      this.finish = done;

      rec.onresult = (e: any) => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const alt = res[0];
          if (res.isFinal) {
            finals += (finals ? ' ' : '') + alt.transcript.trim();
            if (typeof alt.confidence === 'number' && alt.confidence > 0) confs.push(alt.confidence);
          } else {
            interim += alt.transcript;
          }
        }
        opts.onInterim((finals + ' ' + interim).trim());
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => rec.stop(), opts.silenceMs);
      };
      rec.onerror = (e: any) => {
        const err = e?.error as string;
        if (err === 'no-speech') status = 'no-speech';
        else if (err === 'not-allowed' || err === 'service-not-allowed') status = 'denied';
        else if (err === 'network') status = 'network';
        else if (err === 'aborted') status = 'aborted';
        else status = 'error';
      };
      rec.onend = () => {
        const transcript = (finals || interim).trim();
        const confidence = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : -1;
        if (status === 'ok' && !transcript) status = 'no-speech';
        done({ status: transcript && status !== 'aborted' ? 'ok' : status, transcript, confidence });
      };
      try {
        rec.start();
      } catch {
        done({ status: 'error', transcript: '', confidence: -1 });
      }
    });
  }

  stop(): void {
    this.rec?.stop();
  }

  abort(): void {
    const f = this.finish;
    try {
      this.rec?.abort();
    } catch {
      /* ignore */
    }
    f?.({ status: 'aborted', transcript: '', confidence: -1 });
  }
}

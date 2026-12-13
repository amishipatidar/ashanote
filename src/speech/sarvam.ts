/**
 * Live speech recognition via our local server-side Sarvam proxy (`/api/stt`).
 * Records microphone audio via MediaRecorder with simple silence detection,
 * then sends the audio clip to `server/sarvam-proxy.mjs` (`saaras:v4`, `codemix`).
 * API key stays strictly server-side in `.env`.
 */
import { LANGS } from '../i18n/strings';
import type { ListenOptions, ListenResult, Recognizer } from './types';

export async function isSarvamProxyReady(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; keySet?: boolean };
    return Boolean(data.ok && data.keySet);
  } catch {
    return false;
  }
}

export function sarvamListenResult(response: unknown): ListenResult {
  const data = response && typeof response === 'object' ? response : {};
  const transcript = 'transcript' in data && typeof data.transcript === 'string' ? data.transcript.trim() : '';
  if (!transcript) return { status: 'no-speech', transcript: '', confidence: -1 };

  const tag = 'language_code' in data && typeof data.language_code === 'string'
    ? data.language_code.trim().toLowerCase().split('-')[0] : '';
  const probability = 'language_probability' in data ? data.language_probability : null;
  // Short clips and low language confidence need a choice before switching the read-back.
  const reliable = typeof probability === 'number' && probability >= 0.8 && probability <= 1
    && transcript.split(/\s+/u).length >= 3;
  const detectedLanguage = reliable ? LANGS.find(lang => lang.code === tag)?.code ?? null : null;
  return { status: 'ok', transcript, confidence: -1, detectedLanguage };
}

export class SarvamRecognizer implements Recognizer {
  readonly kind = 'live' as const;
  private recorder: MediaRecorder | null = null;
  private finish: ((r: ListenResult) => void) | null = null;
  private aborted = false;

  listen(opts: ListenOptions): Promise<ListenResult> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return Promise.resolve({ status: 'unsupported', transcript: '', confidence: -1 });
    }

    this.aborted = false;
    return new Promise((resolve) => {
      let settled = false;
      let stream: MediaStream | null = null;
      let ctx: AudioContext | null = null;
      let raf = 0;
      let maxTimer: ReturnType<typeof setTimeout> | null = null;
      let silenceTimer: ReturnType<typeof setTimeout> | null = null;
      // Optional visual-only live caption preview while MediaRecorder captures audio for Sarvam.
      /* eslint-disable @typescript-eslint/no-explicit-any */
      let previewRec: any = null;

      const cleanup = () => {
        cancelAnimationFrame(raf);
        if (maxTimer) clearTimeout(maxTimer);
        if (silenceTimer) clearTimeout(silenceTimer);
        try {
          previewRec?.abort();
        } catch {
          /* ignore */
        }
        stream?.getTracks().forEach((t) => t.stop());
        void ctx?.close().catch(() => {});
        this.recorder = null;
        this.finish = null;
      };

      const done = (r: ListenResult) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(r);
      };
      this.finish = done;

      (async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          done({ status: 'denied', transcript: '', confidence: -1 });
          return;
        }
        if (this.aborted) {
          done({ status: 'aborted', transcript: '', confidence: -1 });
          return;
        }

        const mime = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        this.recorder = rec;
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        const stopRec = () => {
          if (rec.state === 'recording') rec.stop();
        };

        maxTimer = setTimeout(stopRec, opts.maxMs);
        silenceTimer = setTimeout(stopRec, 8000);

        // Simple voice-activity silence detector so user doesn't have to tap Done.
        let heardSpeech = false;
        try {
          const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (Ctor) {
            ctx = new Ctor();
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            src.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            const tick = () => {
              if (settled || rec.state !== 'recording') return;
              analyser.getByteFrequencyData(data);
              let peak = 0;
              for (let i = 0; i < Math.min(14, data.length); i++) if (data[i] > peak) peak = data[i];
              if (peak > 16) {
                heardSpeech = true;
                if (silenceTimer) clearTimeout(silenceTimer);
                silenceTimer = setTimeout(stopRec, opts.silenceMs);
              }
              raf = requestAnimationFrame(tick);
            };
            raf = requestAnimationFrame(tick);
          }
        } catch {
          /* rely on maxTimer / Done button */
        }

        rec.onstop = async () => {
          try {
            previewRec?.abort();
          } catch {
            /* ignore */
          }
          if (this.aborted) {
            done({ status: 'aborted', transcript: '', confidence: -1 });
            return;
          }
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          if (blob.size < 800 || (!heardSpeech && blob.size < 4000)) {
            done({ status: 'no-speech', transcript: '', confidence: -1 });
            return;
          }
          opts.onInterim('Transcribing with Sarvam…');
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 8000);
          try {
            const res = await fetch('/api/stt', {
              method: 'POST',
              signal: ctrl.signal,
              headers: {
                'Content-Type': blob.type || 'audio/webm',
                // Short replies like “gender” use the visit language detected from the full note.
                ...(!opts.continuous && { 'X-Visit-Language': opts.lang }),
              },
              body: blob,
            });
            clearTimeout(t);
            if (!res.ok) {
              done({ status: 'network', transcript: '', confidence: -1 });
              return;
            }
            done(sarvamListenResult(await res.json()));
          } catch {
            clearTimeout(t);
            done({ status: 'network', transcript: '', confidence: -1 });
          }
        };

        rec.start(250);

        // Start best-effort live caption preview (never blocks Sarvam recording).
        try {
          const w = window as any;
          const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
          if (Ctor) {
            previewRec = new Ctor();
            previewRec.lang = opts.lang;
            previewRec.continuous = opts.continuous;
            previewRec.interimResults = true;
            let finals = '';
            previewRec.onresult = (e: any) => {
              let interim = '';
              for (let i = e.resultIndex; i < e.results.length; i++) {
                const res = e.results[i];
                if (res.isFinal) finals += (finals ? ' ' : '') + res[0].transcript.trim();
                else interim += res[0].transcript;
              }
              const live = (finals + ' ' + interim).trim();
              if (live && rec.state === 'recording') opts.onInterim(live);
            };
            previewRec.onerror = () => {};
            previewRec.start();
          }
        } catch {
          /* ignore preview errors */
        }
      })();
    });
  }

  stop(): void {
    if (this.recorder?.state === 'recording') this.recorder.stop();
  }

  abort(): void {
    this.aborted = true;
    try {
      if (this.recorder?.state === 'recording') this.recorder.stop();
    } catch {
      /* ignore */
    }
    this.finish?.({ status: 'aborted', transcript: '', confidence: -1 });
  }
}

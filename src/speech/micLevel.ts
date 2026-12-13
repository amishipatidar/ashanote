import { useEffect, useRef, useState } from 'react';

const BARS = 7;
const IDLE = Array<number>(BARS).fill(0.18);

/**
 * Samples live microphone amplitude via Web Audio AnalyserNode for visual feedback.
 * Falls back to speech-activity pulsing if the OS mic is exclusively held by SpeechRecognition
 * or in Demo Mode.
 */
export function useMicLevel(active: boolean, demo: boolean, interim: string): number[] {
  const [levels, setLevels] = useState<number[]>(IDLE);
  const interimRef = useRef(interim);
  const lastInterimChangeRef = useRef(0);
  if (interim !== interimRef.current) {
    interimRef.current = interim;
    lastInterimChangeRef.current = Date.now();
  }

  useEffect(() => {
    if (!active) {
      setLevels(IDLE);
      return;
    }

    const pulseWave = (t: number, speaking: boolean) =>
      Array.from({ length: BARS }, (_, i) =>
        speaking ? 0.28 + 0.58 * Math.abs(Math.sin(t + i * 0.7)) : 0.18 + 0.08 * Math.abs(Math.sin(t * 0.5 + i)),
      );

    if (demo || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      let t = 0;
      const id = setInterval(() => {
        t += 0.45;
        const cur = interimRef.current;
        const speaking = cur.length > 0 && !cur.includes('background noise');
        setLevels(pulseWave(t, speaking));
      }, 90);
      return () => clearInterval(id);
    }

    let cancelled = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let phase = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        if (ctx.state === 'suspended') await ctx.resume();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          const bins = Math.min(14, data.length);
          let peak = 0;
          for (let i = 0; i < bins; i++) if (data[i] > peak) peak = data[i];

          if (peak > 4) {
            setLevels(
              Array.from({ length: BARS }, (_, i) => {
                const idx = Math.floor((i * bins) / BARS);
                return Math.max(0.18, Math.min(1, (data[idx] ?? 0) / 80));
              }),
            );
          } else {
            // If macOS/Chrome SpeechRecognition holds exclusive mic input, pulse on interim speech updates.
            phase += 0.25;
            const recentlySpoke = Date.now() - lastInterimChangeRef.current < 900 && interimRef.current.length > 0;
            setLevels(pulseWave(phase, recentlySpoke));
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        const id = setInterval(() => {
          phase += 0.45;
          const recentlySpoke = Date.now() - lastInterimChangeRef.current < 900 && interimRef.current.length > 0;
          setLevels(pulseWave(phase, recentlySpoke));
        }, 90);
        if (cancelled) clearInterval(id);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => { });
    };
  }, [active, demo]);

  return levels;
}

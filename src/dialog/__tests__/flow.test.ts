import { describe, expect, it } from 'vitest';
import { VisitFlow } from '../flow';
import type { DangerFlag } from '../../safety/dangerRules';
import type { VisitRecord } from '../../nlu/types';
import type { ListenResult, Recognizer } from '../../speech/types';
import type { Synth } from '../../speech/synth';

class ScriptedRecognizer implements Recognizer {
  readonly kind = 'demo' as const;
  private i = 0;
  constructor(private steps: Partial<ListenResult>[]) {}

  async listen(): Promise<ListenResult> {
    const s = this.steps[this.i++] ?? { status: 'ok', transcript: 'yes', confidence: 1 };
    return {
      status: s.status ?? 'ok',
      transcript: s.transcript ?? '',
      confidence: s.confidence ?? 0.95,
      viaTap: s.viaTap,
    };
  }
  stop() {}
  abort() {}
}

class SilentSynth implements Synth {
  spoken: string[] = [];
  async speak(text: string): Promise<void> {
    this.spoken.push(text);
  }
  cancel() {}
  hasVoice() {
    return true;
  }
}

async function runFlow(steps: Partial<ListenResult>[], lang: 'en' | 'hi' = 'en') {
  const synth = new SilentSynth();
  let saved: { rec: VisitRecord; flags: DangerFlag[] } | null = null;
  const flow = new VisitFlow({
    recognizer: new ScriptedRecognizer(steps),
    synth,
    lang,
    onChange: () => {},
    onSave: (rec, flags) => {
      saved = { rec, flags };
    },
  });
  await flow.run();
  return { state: flow.state, saved: saved as { rec: VisitRecord; flags: DangerFlag[] } | null, spoken: synth.spoken };
}

describe('VisitFlow end-to-end', () => {
  it('1. Happy path: pregnancy danger sign triggers MCP Card referral', async () => {
    const { state, saved } = await runFlow([
      { transcript: 'Sunita is 7 months pregnant, swelling and headache for 2 days' },
      { transcript: 'yes' },
    ]);
    expect(state.phase).toBe('done');
    expect(state.outcome).toBe('referral');
    expect(saved?.rec.name.value).toBe('Sunita');
    expect(saved?.flags.every((f) => f.source === 'MCP')).toBe(true);
  });

  it('2. Spoken correction loop updates age while keeping pregnancy month', async () => {
    const { state, saved } = await runFlow([
      { transcript: 'Kamla ko paanchva mahina hai, umar 28 saal, halka bukhar hai kal se' },
      { transcript: 'no' },
      { transcript: 'age 30 years' },
      { transcript: 'yes' },
    ]);
    expect(state.phase).toBe('done');
    expect(state.outcome).toBe('nomatch');
    expect(saved?.rec.ageYears).toBe(30);
    expect(saved?.rec.pregnancyMonth).toBe(5);
  });

  it('3. Missing category & name triggers targeted follow-up questions', async () => {
    const { state, saved, spoken } = await runFlow([
      { transcript: 'cough and weakness for 3 days' },
      { transcript: 'elder' },
      { transcript: 'Geeta' },
      { transcript: 'yes' },
    ]);
    expect(state.phase).toBe('done');
    expect(state.outcome).toBe('nochecklist');
    expect(saved?.rec.name.value).toBe('Geeta');
    expect(saved?.rec.category.value).toBe('elder');
    expect(spoken.some((s) => s.includes('Who is this'))).toBe(true);
    expect(spoken.some((s) => s.includes('What is their name'))).toBe(true);
  });

  it('4. Low-confidence danger sign asks confirmation; "no" clears false alarm', async () => {
    const { state, saved, spoken } = await runFlow([
      { transcript: 'Meena ko aathva mahina hai, khoon aa raha hai', confidence: 0.55 },
      { transcript: 'yes' },
      { transcript: 'no' }, // rejects misheard "bleeding"
    ]);
    expect(state.phase).toBe('done');
    expect(state.outcome).toBe('nomatch');
    expect(saved?.flags).toEqual([]);
    expect(spoken.some((s) => s.toLowerCase().includes('bleeding'))).toBe(true);
  });

  it('5. Low-confidence danger sign confirmed "yes" triggers referral', async () => {
    const { state, saved } = await runFlow([
      { transcript: 'Meena is 8 months pregnant, bleeding', confidence: 0.55 },
      { transcript: 'yes' },
      { transcript: 'yes' },
    ]);
    expect(state.phase).toBe('done');
    expect(state.outcome).toBe('referral');
    expect(saved?.flags.length).toBeGreaterThan(0);
  });

  it('6. Two noisy/empty attempts switch to TapFallback and save cleanly', async () => {
    const synth = new SilentSynth();
    let saved: { rec: VisitRecord; flags: DangerFlag[] } | null = null;
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([{ status: 'no-speech' }, { status: 'no-speech' }]),
      synth,
      lang: 'en',
      onChange: (s) => {
        if (s.inFallback && s.phase === 'fallback') {
          flow.submitFallback({ category: 'newborn', symptoms: ['not_feeding'], name: 'Rani' });
        }
      },
      onSave: (rec, flags) => {
        saved = { rec, flags };
      },
    });
    await flow.run();
    expect(flow.state.phase).toBe('done');
    expect(flow.state.outcome).toBe('referral');
    expect((saved as { rec: VisitRecord; flags: DangerFlag[] } | null)?.flags[0].source).toBe('HBNC');
  });

  it('7. Network error (e.g. Brave) sets clear error and enters fallback immediately', async () => {
    const synth = new SilentSynth();
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([{ status: 'network' }]),
      synth,
      lang: 'en',
      onChange: (s) => {
        if (s.inFallback && s.phase === 'fallback') {
          flow.submitFallback({ category: 'elder', symptoms: ['cough'], name: null });
        }
      },
      onSave: () => {},
    });
    await flow.run();
    expect(flow.state.error).toContain('Brave');
    expect(flow.state.phase).toBe('done');
  });
});

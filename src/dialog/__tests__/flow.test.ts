import { describe, expect, it, vi } from 'vitest';
import { DemoRecognizer, demoScenarioForLang } from '../../speech/demo';
import { STRINGS } from '../../i18n/strings';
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


describe('explicit confirmation before saving', () => {
  it.each(['banana', '', 'no'])('does not save after four unconfirmed replies: %j', async (reply) => {
    const steps: Partial<ListenResult>[] = [
      { transcript: 'name Sunita, 7 months pregnant, headache' },
    ];
    for (let i = 0; i < 4; i++) {
      steps.push({ transcript: reply, status: reply ? 'ok' : 'no-speech' });
      if (reply === 'no') steps.push({ transcript: 'banana' });
    }
    const { state, saved } = await runFlow(steps);
    expect(saved).toBeNull();
    expect(state.phase).toBe('error');
    expect(state.error).toContain('not saved');
    expect(state.record?.name.value).toBe('Sunita');
    expect(state.outcome).toBeNull();
  });

  it('does not save a correction on the last round without confirming it', async () => {
    const { saved, state } = await runFlow([
      { transcript: 'name Kamla, 5 months pregnant, age 28 years' },
      ...['banana', 'banana', 'banana', 'age 30 years'].map((transcript) => ({ transcript })),
    ]);
    expect(saved).toBeNull();
    expect(state.record?.ageYears).toBe(30);
    expect(state.phase).toBe('error');
  });

  it('still saves when the fourth reply is an explicit yes', async () => {
    const { saved, state } = await runFlow([
      { transcript: 'name Sunita, 7 months pregnant, headache' },
      ...['banana', 'banana', 'banana', 'yes'].map((transcript) => ({ transcript })),
    ]);
    expect(saved?.rec.name.value).toBe('Sunita');
    expect(state.phase).toBe('done');
  });

  it.each(['banana', ''])('does not treat an unclear danger-sign answer as confirmation: %j', async (transcript) => {
    const { saved, state } = await runFlow([
      { transcript: 'name Meena, 8 months pregnant, bleeding', confidence: 0.55 },
      { transcript: 'yes' },
      { transcript, status: transcript ? 'ok' : 'no-speech' },
    ]);
    expect(saved).toBeNull();
    expect(state.phase).toBe('error');
    expect(state.error).toContain('not saved');
  });
});

describe('actual correction demo scripts', () => {
  it.each(['en', 'hi', 'mr', 'ta'] as const)('preserves the name and corrects age to 30 in %s', async (lang) => {
    vi.useFakeTimers();
    try {
      const onSave = vi.fn();
      const flow = new VisitFlow({
        recognizer: new DemoRecognizer(demoScenarioForLang('correction', lang), STRINGS[lang].yes, STRINGS[lang].no),
        synth: new SilentSynth(), lang, onChange: () => {}, onSave,
      });
      const running = flow.run();
      await vi.runAllTimersAsync();
      await running;
      expect(onSave).toHaveBeenCalledTimes(1);
      expect(flow.state.phase).toBe('done');
      expect(flow.state.record?.name.value).toBe(lang === 'hi' ? 'कमला' : 'Kamla');
      expect(flow.state.record?.ageYears).toBe(30);
      expect(flow.state.record?.pregnancyMonth).toBe(5);
      expect(flow.state.flags).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});


describe('honest recognition feedback', () => {
  it.each([
    { transcript: 'Yes brother', confidence: 0.97, status: 'ok' as const, detailMessage: true },
    { transcript: '', confidence: -1, status: 'no-speech' as const, detailMessage: false },
    { transcript: 'Yes brother', confidence: 0.2, status: 'ok' as const, detailMessage: false },
  ])('distinguishes unusable content from unclear audio: $status / $confidence', async ({ detailMessage, ...step }) => {
    const synth = new SilentSynth();
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([step, step]), synth, lang: 'en',
      onSave: () => {},
      onChange: (s) => {
        if (s.phase === 'fallback') flow.submitFallback({ category: 'elder', symptoms: ['cough'], name: null });
      },
    });
    await flow.run();
    expect(synth.spoken[1]).toBe(detailMessage ? STRINGS.en.noVisitDetails : STRINGS.en.noiseRetry);
    expect(synth.spoken[2]).toBe(detailMessage ? `${STRINGS.en.noVisitDetails} ${STRINGS.en.fallbackIntro}` : STRINGS.en.fallbackIntro);
    if (detailMessage) expect(synth.spoken).not.toContain(STRINGS.en.noiseRetry);
  });
});

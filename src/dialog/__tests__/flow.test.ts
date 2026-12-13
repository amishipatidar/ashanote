import { describe, expect, it, vi } from 'vitest';
import { DemoRecognizer, demoScenarioForLang } from '../../speech/demo';
import { sarvamListenResult } from '../../speech/sarvam';
import type { Lang } from '../../nlu/types';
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
      detectedLanguage: s.detectedLanguage,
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
    expect(state.phase).toBe('unconfirmed');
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
    expect(state.phase).toBe('unconfirmed');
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
    expect(state.phase).toBe('unconfirmed');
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

describe('recoverable visits', () => {
  const note = 'name Kamla, 5 months pregnant, age 28 years, fever';

  it.each(['yes, but age 30 years', 'haan lekin umar tees saal hai', 'हाँ लेकिन उम्र तीस साल है'])(
    'reads the changed age back before saving for %s', async (transcript) => {
      const { saved, spoken } = await runFlow([{ transcript: note }, { transcript }, { transcript: 'yes' }]);
      expect(saved?.rec.ageYears).toBe(30);
      expect(spoken.filter(s => s.includes(STRINGS.en.sahiHai))).toHaveLength(2);
      expect(spoken.find(s => s.includes('30'))).toContain(STRINGS.en.sahiHai);
    },
  );

  it('never saves an unrecognised qualification as an affirmative', async () => {
    const { saved } = await runFlow([{ transcript: note },
      ...Array.from({ length: 4 }, () => ({ transcript: 'yes but something is wrong' }))]);
    expect(saved).toBeNull();
  });

  it.each(['yes but no fever', 'no fever'])('preserves negation in %s', async (transcript) => {
    const { saved } = await runFlow([{ transcript: note }, { transcript }, { transcript: 'yes' }]);
    expect(saved).not.toBeNull();
    expect(saved!.rec.symptoms).not.toContain('fever');
  });

  it('confirms a flag when the recognizer supplies no confidence', async () => {
    const { spoken, saved } = await runFlow([{ transcript: 'name Meena, 8 months pregnant, bleeding', confidence: -1 },
      { transcript: 'yes' }, { transcript: 'no' }]);
    expect(spoken).toContain(STRINGS.en.confirmSymptom(STRINGS.en.symptoms.bleeding));
    expect(saved?.flags).toEqual([]);
  });

  it('keeps a live draft and completes follow-ups by text after a network error', async () => {
    const recognizer = new ScriptedRecognizer([{ transcript: note }, { status: 'network' }]);
    const listen = vi.spyOn(recognizer, 'listen');
    const onSave = vi.fn();
    const replies = ['yes but age 30 years', 'yes'];
    const flow = new VisitFlow({
      recognizer, synth: new SilentSynth(), lang: 'en', onSave,
      onChange(state) {
        if (state.phase === 'manual' && replies.length) flow.tap(replies.shift()!);
      },
    });
    await flow.run();
    expect(listen).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(flow.state.record?.ageYears).toBe(30);
    expect(flow.state.phase).toBe('done');
  });

  it('allows one retry of a failed save without another dictation or duplicate success', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('quota')).mockResolvedValue(undefined);
    const synth = new SilentSynth();
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([{ transcript: note }, { transcript: 'yes' }]),
      synth, lang: 'en', onSave,
      onChange(state) {
        if (state.phase !== 'unsaved') return;
        expect(state.error).toBe(STRINGS.en.saveFailed);
        expect(state.outcome).toBeNull();
        expect(state.record?.ageYears).toBe(28);
        expect(synth.spoken).not.toContain(STRINGS.en.savedNoMatch);
        flow.retrySave();
        flow.retrySave();
      },
    });
    await flow.run();
    expect(flow.state.phase).toBe('done');
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave.mock.calls[0]).toEqual(onSave.mock.calls[1]);
    expect(synth.spoken.filter(s => s === STRINGS.en.savedNoMatch)).toHaveLength(1);
  });
});

describe('visit language', () => {
  const transcript = 'name Kamla, age 28 years, cough';
  const response = (code: unknown, probability: unknown, text = transcript) =>
    sarvamListenResult({ transcript: text, language_code: code, language_probability: probability });

  it.each(['hi', 'en', 'mr', 'ta'] as const)('uses the detected %s for read-back and saving', async lang => {
    const first = response(lang + '-IN', 0.94);
    expect(first.confidence).toBe(-1);
    const speak = vi.fn(async (_text: string, _lang: string) => {});
    const onSave = vi.fn();
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([first, { transcript: 'age 30 years', detectedLanguage: 'en' }, { transcript: 'yes' }]),
      synth: { speak, cancel() {}, hasVoice() { return true; } }, lang: 'en', onChange() {}, onSave,
    });
    await flow.run();
    expect(speak.mock.calls[0][1]).toBe('en-IN');
    expect(speak.mock.calls.slice(1).every(([, locale]) => locale === lang + '-IN')).toBe(true);
    expect(speak.mock.calls.some(([text]) => text.includes('30') && text.includes(STRINGS[lang].sahiHai))).toBe(true);
    expect(flow.state.languageSource).toBe('detected');
    expect(onSave.mock.calls[0][2]).toBe(lang);
  });

  it.each([
    ['ta-IN', 0.79], ['bn-IN', 0.99], [null, 0.95], ['hi-IN', null], ['hi-IN', 2], ['mr-IN', '0.9'],
  ])('asks once for a choice when Sarvam returns %s / %s', async (code, probability) => {
    const recognizer = new ScriptedRecognizer([response(code, probability), { transcript: 'yes', detectedLanguage: 'en' }]);
    const synth = new SilentSynth();
    const flow = new VisitFlow({ recognizer, synth, lang: 'en', onSave() {},
      onChange(s) { if (s.phase === 'choose-language') flow.chooseLanguage('ta'); },
    });
    await flow.run();
    expect(flow.state.visitLang).toBe('ta');
    expect(flow.state.record?.transcript).toBe(transcript);
    expect(flow.state.phase).toBe('done');
    expect(synth.spoken.filter(p => p === STRINGS.en.chooseVisitLanguage)).toHaveLength(1);
  });

  it('keeps a short unmatched transcript through language choice and tap entry', async () => {
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([response('hi-IN', 1, 'Sunita')]), synth: new SilentSynth(),
      lang: 'en', onSave() {},
      onChange(s) {
        if (s.phase === 'choose-language') flow.chooseLanguage('hi');
        if (s.phase === 'fallback') flow.submitFallback({ category: 'other', name: 'Sunita', symptoms: [] });
      },
    });
    await flow.run();
    expect(flow.state.languageSource).toBe('chosen');
    expect(flow.state.record?.transcript).toBe('Sunita');
  });

  it('repeats a pending read-back after a manual override without consuming confirmation', async () => {
    const synth = new SilentSynth();
    const flow = new VisitFlow({
      recognizer: new ScriptedRecognizer([response('hi-IN', 1), { transcript: 'yes' }]), synth,
      lang: 'en', onSave() {},
      onChange(s) {
        if (s.expect === 'yesno' && s.languageSource === 'detected') flow.chooseLanguage('mr');
      },
    });
    await flow.run();
    for (const lang of ['hi', 'mr'] as Lang[]) expect(synth.spoken.some(p => p.endsWith(STRINGS[lang].sahiHai))).toBe(true);
    expect(flow.state.visitLang).toBe('mr');
    expect(flow.state.phase).toBe('done');
  });

  it('cancels an unresolved language choice without saving', async () => {
    const onSave = vi.fn();
    const flow = new VisitFlow({ recognizer: new ScriptedRecognizer([response('hi-IN', null)]),
      synth: new SilentSynth(), lang: 'en', onSave, onChange(s) { if (s.phase === 'choose-language') flow.cancel(); },
    });
    await flow.run();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('uses the preferred language for a recognizer without detection', async () => {
    const { state, spoken } = await runFlow([{ transcript }, { transcript: 'yes' }], 'hi');
    expect(state.visitLang).toBe('hi');
    expect(state.languageSource).toBe('preference');
    expect(spoken).not.toContain(STRINGS.hi.chooseVisitLanguage);
  });
});

describe('editing the symptom list', () => {
  const note = 'name Random age 30 years had fits';

  it.each([
    ['Symptoms', 'cough', ['cough']],
    ['change the symptoms', 'no symptoms', []],
    ['लक्षण', 'remove fits', []],
    ['அறிகுறிகள்', 'add cough', ['convulsions', 'cough']],
  ])('treats %s as a field and reads the correction back before saving', async (field, answer, symptoms) => {
    const { saved, spoken } = await runFlow([note, 'no', String(field), String(answer), 'yes'].map(transcript => ({ transcript })));
    expect(spoken).toContain(STRINGS.en.editSymptoms);
    expect(spoken.filter(s => s.endsWith(STRINGS.en.sahiHai))).toHaveLength(2);
    expect(saved?.rec).toMatchObject({ name: { value: 'Random' }, ageYears: 30, symptoms });
    if (!symptoms.length) expect(spoken.some(s => s.includes(STRINGS.en.noSymptoms))).toBe(true);
  });

  it('waits for a tap after an unrecognised symptom and still requires final confirmation', async () => {
    const onSave = vi.fn();
    const flow = new VisitFlow({ lang: 'en', synth: new SilentSynth(), onSave,
      recognizer: new ScriptedRecognizer([note, 'no, symptoms', 'banana'].map(transcript => ({ transcript }))),
      onChange(s) {
        if (s.phase !== 'manual') return;
        expect(onSave).not.toHaveBeenCalled();
        if (s.expect === 'symptoms') {
          expect(s.record?.symptoms).toEqual(['convulsions']);
          flow.submitSymptoms(['cough']);
        } else if (s.expect === 'yesno') {
          expect(s.record?.symptoms).toEqual(['cough']);
          flow.tap('yes');
        }
      },
    });
    await flow.run();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('resumes the same unconfirmed draft and saves only after explicit approval', async () => {
    const onSave = vi.fn();
    const recognizer = new ScriptedRecognizer([note, 'hmm', 'hmm', 'hmm', 'hmm'].map(transcript => ({ transcript })));
    const listen = vi.spyOn(recognizer, 'listen');
    const replies = ['no', 'Symptoms', 'no symptoms', 'yes'];
    const flow = new VisitFlow({ lang: 'en', recognizer, synth: new SilentSynth(), onSave,
      onChange(s) { if (s.phase === 'manual') flow.tap(replies.shift()!); },
    });
    await flow.run();
    expect(flow.state.phase).toBe('unconfirmed');
    expect(onSave).not.toHaveBeenCalled();
    flow.resumeReview();
    flow.resumeReview();
    await vi.waitFor(() => expect(flow.state.phase).toBe('done'));
    expect(listen).toHaveBeenCalledTimes(5);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({ transcript: note, symptoms: [], ageYears: 30 });
  });
});

describe('field corrections after rejecting the read-back', () => {
  const note = 'name Meena age 30 years had fits';
  it.each([
    ['gender', 'female', { gender: 'female' }],
    ['please change the gender', 'nonbinary', { gender: 'nonbinary' }],
    ['लिंग', 'महिला', { gender: 'महिला' }],
    ['பெயர்', 'Priya', { name: { value: 'Priya' } }],
    ['age', 'twenty five', { ageYears: 25 }],
    ['age', '6 months', { childAgeMonths: 6, ageYears: null }],
    ['category', 'other', { category: { value: 'other' } }],
    ['symptom duration', 'two days', { durationDays: 2 }],
    ['pregnancy month', 'seven', { pregnancyMonth: 7 }],
    ['symptoms are wrong', 'replace fits with cough', { symptoms: ['cough'] }],
  ])('asks for %s, applies %s, and reads the change before saving', async (field, value, expected) => {
    const { saved, spoken } = await runFlow([note, 'no', String(field), String(value), 'yes'].map(transcript => ({ transcript })));
    expect(saved?.rec).toMatchObject(expected);
    expect(spoken.filter(line => line.endsWith(STRINGS.en.sahiHai))).toHaveLength(2);
    expect(spoken.some(line => line.includes(STRINGS.en.didntUnderstand))).toBe(false);
  });

  it('keeps asking for a correction after an unknown field and accepts an inline answer', async () => {
    const { saved, spoken } = await runFlow([note, 'no', 'xyz', 'change the gender to female', 'yes'].map(transcript => ({ transcript })));
    expect(saved?.rec).toMatchObject({ gender: 'female', name: { value: 'Meena' }, symptoms: ['convulsions'] });
    expect(spoken.at(-2)).toContain('Gender female');
    expect(spoken.join(' ')).not.toContain(STRINGS.en.sayYesNo);
  });
});

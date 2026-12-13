/**
 * DEMO MODE recogniser. Feeds pre-scripted utterances through exactly the same
 * pipeline as live speech. Always labelled "DEMO" in the UI. Not live speech.
 */
import type { ListenOptions, ListenResult, Recognizer } from './types';

export interface DemoStep {
  text: string;
  /** Simulated recogniser confidence (default 0.92). */
  confidence?: number;
  /** Simulate background noise / nothing usable heard. */
  noise?: boolean;
  detectedLanguage?: ListenResult['detectedLanguage'];
}

export interface DemoScenario {
  id: string;
  title: string;
  description: string;
  steps: DemoStep[];
  /** After scripted steps finish, wait for tap/typed reply instead of auto-confirming. */
  waitAfterSteps?: boolean;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'preg-danger',
    title: '1 · Pregnancy danger sign',
    description: 'Swelling + headache in month 7 → MCP Card danger sign → referral',
    steps: [{ text: 'Sunita is 7 months pregnant, swelling in feet and headache for 2 days' }, { text: 'haan' }],
  },
  {
    id: 'correction',
    title: '2 · Voice correction',
    description: 'Wrong age heard → "no" → "age 30 years" → re-read → confirm',
    steps: [
      { text: 'Kamla is 5 months pregnant, age 28 years, mild fever since yesterday' },
      { text: 'haan' }, // Confirm the low-confidence name before correcting the read-back.
      { text: 'nahi' },
      { text: 'age 30 years' },
      { text: 'haan' },
    ],
  },
  {
    id: 'newborn',
    title: '3 · Newborn not feeding',
    description: 'HBNC danger signs: not feeding + lethargic',
    steps: [{ text: 'Rekha has a 6 days old newborn, not feeding and lethargic' }, { text: 'haan' }],
  },
  {
    id: 'low-confidence',
    title: '4 · Unsure danger sign is confirmed',
    description: 'Low recogniser confidence on "bleeding" → app asks before alerting',
    steps: [
      { text: 'Meena is 8 months pregnant, bleeding' },
      { text: 'haan' },
      { text: 'haan' },
    ],
  },
  {
    id: 'missing',
    title: '5 · Missing detail → one follow-up question',
    description: 'Category not said → app asks once → elder (no checklist, record only)',
    steps: [{ text: 'Geeta has cough and weakness for 3 days' }, { text: 'elder' }, { text: 'haan' }],
  },
  {
    id: 'noise',
    title: '6 · Noisy room → tap fallback',
    description: 'Two failed attempts → large tap-to-choose buttons',
    steps: [{ text: '', noise: true }, { text: '', noise: true }],
  },
  {
    id: 'visit-language',
    title: '7 · Automatic visit language',
    description: 'Simulated Hindi detection. Try an English correction or change the read-back language.',
    steps: [{ text: 'नाम कमला है उम्र 28 साल है खांसी है', detectedLanguage: 'hi' }],
    waitAfterSteps: true,
  },
];

const HI_STEPS: Record<string, DemoStep[]> = {
  'preg-danger': [{ text: 'सुनीता को सातवां महीना है, आज पैर में सूजन और सिर दर्द बता रही थी, दो दिन से' }, { text: 'हाँ' }],
  correction: [
    { text: 'कमला को पांचवां महीना है, उम्र 28 साल, कल से हल्का बुखार है' },
    { text: 'नहीं' },
    { text: 'उम्र तीस साल है' },
    { text: 'हाँ' },
  ],
  newborn: [{ text: 'रेखा का बच्चा 6 दिन का है, दूध नहीं पी रहा और सुस्त है' }, { text: 'हाँ' }],
  'low-confidence': [{ text: 'मीना को आठवां महीना है, खून आ रहा है', confidence: 0.55 }, { text: 'हाँ' }, { text: 'हाँ' }],
  missing: [{ text: 'गीता को तीन दिन से खांसी और कमजोरी है' }, { text: 'बुज़ुर्ग हैं' }, { text: 'हाँ' }],
};

export function demoScenarioForLang(id: string, lang: string): DemoScenario {
  const base = DEMO_SCENARIOS.find((s) => s.id === id) ?? DEMO_SCENARIOS[0];
  if (lang === 'hi' && HI_STEPS[base.id]) return { ...base, steps: HI_STEPS[base.id] };
  if (base.id === 'low-confidence') {
    return { ...base, steps: [{ ...base.steps[0], confidence: 0.55 }, ...base.steps.slice(1)] };
  }
  return base;
}

export class DemoRecognizer implements Recognizer {
  readonly kind = 'demo' as const;
  private i = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private finish: ((r: ListenResult) => void) | null = null;
  private current = '';

  constructor(
    private scenario: DemoScenario,
    private yesWord = 'Yes',
    private noWord = 'No',
  ) {}

  listen(opts: ListenOptions): Promise<ListenResult> {
    const rawStep = this.scenario.steps[this.i++];
    if (!rawStep && this.scenario.waitAfterSteps) {
      return new Promise((resolve) => {
        this.finish = (r) => {
          this.finish = null;
          resolve(r);
        };
      });
    }
    const base = rawStep ?? { text: this.yesWord };
    const activeStep =
      base.text === 'haan' ? { ...base, text: this.yesWord } : base.text === 'nahi' ? { ...base, text: this.noWord } : base;
    return new Promise((resolve) => {
      this.finish = (r) => {
        this.timers.forEach(clearTimeout);
        this.timers = [];
        this.finish = null;
        resolve(r);
      };
      if (activeStep.noise) {
        opts.onInterim('… (background noise) …');
        this.timers.push(setTimeout(() => this.finish?.({ status: 'no-speech', transcript: '', confidence: -1 }), 1800));
        return;
      }
      const words = activeStep.text.split(' ');
      this.current = '';
      words.forEach((_, k) => {
        this.timers.push(
          setTimeout(() => {
            this.current = words.slice(0, k + 1).join(' ');
            opts.onInterim(this.current);
          }, 600 + k * 170),
        );
      });
      this.timers.push(
        setTimeout(
          () => this.finish?.({ status: 'ok', transcript: activeStep.text, confidence: activeStep.confidence ?? 0.92, detectedLanguage: activeStep.detectedLanguage }),
          600 + words.length * 170 + 500,
        ),
      );
    });
  }

  stop(): void {
    /* demo plays to completion */
  }

  abort(): void {
    this.finish?.({ status: 'aborted', transcript: '', confidence: -1 });
  }
}

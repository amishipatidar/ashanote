import { useState } from 'react';
import type { Strings } from '../i18n/strings';
import type { Category, SymptomId } from '../nlu/types';
import type { FallbackInput } from '../dialog/flow';
import { BigButton, IconMic } from './ui';

const CATS: Category[] = ['pregnant', 'newborn', 'child', 'elder'];
const COMMON: SymptomId[] = [
  'fever',
  'high_fever',
  'bleeding',
  'swelling',
  'headache',
  'breathing_difficulty',
  'not_feeding',
  'convulsions',
  'vomiting_severe',
  'lethargic',
  'reduced_movement',
  'abdominal_pain',
  'jaundice',
  'cough',
  'diarrhoea',
];

export function TapFallback({
  t,
  onSubmit,
  onSpeakName,
  listening,
  interim,
}: {
  t: Strings;
  onSubmit: (f: FallbackInput) => void;
  onSpeakName: () => Promise<string | null>;
  listening: boolean;
  interim: string;
}) {
  const [cat, setCat] = useState<Category | null>(null);
  const [sym, setSym] = useState<SymptomId[]>([]);
  const [name, setName] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <section>
        <h3 className="mb-2 text-sm font-medium text-neutral-700">{t.tapCategory}</h3>
        <div className="grid grid-cols-2 gap-2">
          {CATS.map((c) => (
            <button
              key={c}
              aria-pressed={cat === c}
              onClick={() => setCat(c)}
              className={`min-h-12 rounded-xl border px-3 text-sm font-medium transition ${
                cat === c ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              {t.categories[c]}
            </button>
          ))}
        </div>
      </section>
      <SymptomChoices t={t} options={COMMON} selected={sym} onChange={setSym} />
      <section className="flex items-center gap-3">
        <BigButton tone="secondary" className="flex flex-1 items-center justify-center gap-2" onClick={async () => setName(await onSpeakName())}>
          <IconMic className="h-4 w-4" />
          <span>{t.speakName}</span>
        </BigButton>
        <div className="flex-1 text-sm font-medium text-neutral-800">
          {listening ? interim || '…' : name ?? <span className="font-normal text-neutral-400">{t.nameLater}</span>}
        </div>
      </section>
      <BigButton className="w-full" onClick={() => cat && onSubmit({ category: cat, symptoms: sym, name })}>
        {t.save}
      </BigButton>
    </div>
  );
}

export function SymptomChoices({ t, options, selected, onChange }: {
  t: Strings;
  options: readonly SymptomId[];
  selected: SymptomId[];
  onChange: (value: SymptomId[]) => void;
}) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-medium text-neutral-700">{t.tapSymptoms}</h3>
      <div className="flex flex-wrap gap-1.5">
        {options.map((s) => (
          <button
            key={s}
            aria-pressed={selected.includes(s)}
            onClick={() => onChange(selected.includes(s) ? selected.filter(item => item !== s) : [...selected, s])}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              selected.includes(s) ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {t.symptoms[s]}
          </button>
        ))}
      </div>
    </section>
  );
}

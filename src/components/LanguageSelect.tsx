import { useEffect, useRef, useState } from 'react';
import { LANGS, langMeta } from '../i18n/strings';
import type { Lang } from '../nlu/types';

export function LanguageSelect({ value, onChange, label, experimentalLabel, disabled }: {
  value: Lang;
  onChange: (value: Lang) => void;
  label: string;
  experimentalLabel: string;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);
  return (
    <div ref={root} className="language-picker" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    }}>
      <button ref={trigger} type="button" className="language-select" aria-label={`${label}: ${langMeta(value).label}`} aria-expanded={open} aria-controls="language-options" disabled={disabled} onClick={() => setOpen(!open)}>
        {langMeta(value).label}<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && <fieldset id="language-options" className="language-menu">
        <legend className="sr-only">{label}</legend>
        {LANGS.map((language) => <label key={language.code} className={`language-option ${language.code === value ? 'selected' : ''}`}>
          <input type="radio" name="header-language" value={language.code} checked={language.code === value} onChange={() => onChange(language.code)} onClick={() => { setOpen(false); trigger.current?.focus(); }} />
          <span className="language-check" aria-hidden="true">{language.code === value ? '✓' : ''}</span>
          <span>{language.label}</span>
          {language.experimental && <small>{experimentalLabel}</small>}
        </label>)}
      </fieldset>}
    </div>
  );
}

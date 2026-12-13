import { useEffect, useRef, type ReactNode } from 'react';
import type { Strings } from '../i18n/strings';
import { displaySymptoms } from '../i18n/format';
import type { VisitRecord } from '../nlu/types';
import { hasChecklist, SOURCES, type DangerFlag } from '../safety/dangerRules';

export function IconMic({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

export function IconSettings({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconAlert({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function ModeBadge({ demo, t }: { demo: boolean; t: Strings }) {
  return demo ? (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      {t.demo}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
      {t.live}
    </span>
  );
}

export function DemoBanner({ t }: { t: Strings }) {
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
      {t.demoBanner}
    </div>
  );
}

export function MicButton({ onClick, label }: { onClick?: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="record-button"
    >
      <IconMic className="h-8 w-8" />
      <span className="mt-1.5 text-xs font-medium tracking-wide">{label}</span>
    </button>
  );
}

export function BigButton({
  children,
  onClick,
  tone = 'primary',
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: 'primary' | 'secondary' | 'danger' | 'yes' | 'no';
  className?: string;
}) {
  const tones: Record<string, string> = {
    primary: 'bg-neutral-900 text-white hover:bg-neutral-800',
    secondary: 'bg-white text-neutral-900 border border-neutral-300 hover:bg-neutral-50',
    danger: 'bg-red-700 text-white hover:bg-red-800',
    yes: 'bg-teal-700 text-white hover:bg-teal-800',
    no: 'bg-neutral-800 text-white hover:bg-neutral-700',
  };
  return (
    <button onClick={onClick} className={`min-h-12 rounded-xl px-4 py-3 text-base font-medium transition active:scale-[0.99] ${tones[tone]} ${className}`}>
      {children}
    </button>
  );
}

export function DangerBanner({ flags, t }: { flags: DangerFlag[]; t: Strings }) {
  if (!flags.length) return null;
  const sources = [...new Set(flags.map((f) => SOURCES[f.source].short))].join(', ');
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-950" role="alert">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
          <IconAlert className="h-4 w-4 shrink-0" />
          <span>{t.referTitle}</span>
        </div>
        <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800">{sources}</span>
      </div>
      <ul className="mt-3 divide-y divide-red-200/70 border-t border-red-200/70 text-sm">
        {flags.map((f) => (
          <li key={f.ruleId} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="font-medium capitalize text-red-950">{t.symptoms[f.symptom]}</span>
            <span className="text-right text-xs text-red-800">{f.sign}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function VisitCard({ rec, flags, t, compact = false }: { rec: VisitRecord; flags: DangerFlag[]; t: Strings; compact?: boolean }) {
  const flagged = new Set(flags.map((f) => f.symptom));
  const details: string[] = [];
  if (rec.gender) details.push(`${t.fGender}: ${rec.gender}`);
  if (rec.category.value) details.push(t.categories[rec.category.value]);
  if (rec.pregnancyMonth) details.push(t.pregMonth(rec.pregnancyMonth));
  if (rec.infantAgeDays !== null) details.push(t.days(rec.infantAgeDays));
  if (rec.childAgeMonths !== null) details.push(t.months(rec.childAgeMonths));
  if (rec.ageYears !== null) details.push(`${t.fAge}: ${t.years(rec.ageYears)}`);
  const sym = displaySymptoms(rec.symptoms);

  return (
    <div
      className={`visit-card rounded-xl border bg-white p-4 ${
        flags.length ? 'border-neutral-200 border-l-4 border-l-red-600' : 'border-neutral-200'
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className={`font-semibold text-neutral-900 ${compact ? 'text-base' : 'text-lg'}`}>
          {rec.name.value ?? <span className="font-normal text-neutral-400">{t.nameUnknown}</span>}
        </div>
        {flags.length > 0 && (
          <span className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200">
            {t.referTitle}
          </span>
        )}
      </div>
      {details.length > 0 && <div className="mt-0.5 text-sm text-neutral-600">{details.join(' · ')}</div>}
      {sym.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {sym.map((s) => (
            <span
              key={s}
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                flagged.has(s) ? 'bg-red-50 text-red-800 ring-1 ring-red-200' : 'bg-neutral-100 text-neutral-700'
              }`}
            >
              {t.symptoms[s]}
            </span>
          ))}
        </div>
      )}
      {rec.durationDays !== null && <div className="mt-2 text-xs text-neutral-500">{t.sinceDays(rec.durationDays)}</div>}
      {!compact && rec.followUp && <div className="mt-2 text-sm font-medium text-red-700">{rec.followUp}</div>}
      {!compact && !hasChecklist(rec.category.value) && rec.category.value && (
        <div className="mt-2 text-xs text-neutral-500">{t.noChecklistNote}</div>
      )}
    </div>
  );
}

export function Notice({ t, onSources }: { t: Strings; onSources: () => void }) {
  return (
    <div className="border-t border-neutral-200 pt-3 text-xs leading-relaxed text-neutral-500">
      {t.notice}{' '}
      <button className="font-medium text-neutral-800 underline underline-offset-2" onClick={onSources}>
        {t.sourcesLink}
      </button>
    </div>
  );
}

export function Sheet({ title, onClose, children, closeLabel }: { title: string; onClose: () => void; children: ReactNode; closeLabel: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return (
    <dialog ref={dialog} className="settings-dialog" aria-label={title} onCancel={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dialog-content">
        <div className="mb-5 flex items-center justify-between border-b border-neutral-200 pb-4">
          <h2 className="text-xl font-semibold text-neutral-900">{title}</h2>
          <button className="dialog-close" onClick={onClose}>{closeLabel} <span aria-hidden="true">×</span></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SourcesList() {
  return (
    <div className="space-y-2.5 text-xs text-neutral-600">
      {Object.values(SOURCES).map((s) => (
        <div key={s.id} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <div className="font-semibold text-neutral-900">{s.title}</div>
          <div className="mt-0.5">{s.publisher}</div>
          <div className="mt-0.5 text-neutral-500">{s.section}</div>
        </div>
      ))}
      <p className="pt-1 leading-relaxed text-neutral-500">
        The app matches what the ASHA reported against signs listed in these publications. It is a checklist lookup, not a diagnosis, and has not been
        clinically validated. Elders and other adults: no checklist is applied.
      </p>
    </div>
  );
}

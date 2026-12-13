import type { EditField } from '../nlu/corrections';
import type { Strings } from './strings';
import type { SymptomId, VisitRecord } from '../nlu/types';

/** Hide generic symptoms when a more specific one is present (display only). */
export function displaySymptoms(symptoms: SymptomId[]): SymptomId[] {
  const s = new Set(symptoms);
  if (s.has('high_fever')) s.delete('fever');
  if (s.has('vomiting_severe')) s.delete('vomiting');
  return [...s];
}

export function fieldLabel(t: Strings, field: EditField): string {
  return { symptoms: t.fSymptoms, gender: t.fGender, name: t.fName, age: t.fAge,
    category: t.fCategory, duration: t.fDuration, pregnancyMonth: t.fPregnancyMonth }[field];
}

/** Text read back to the worker. Numbers are kept as digits so TTS says them aloud for confirmation. */
export function summarize(rec: VisitRecord, t: Strings): string {
  const parts: string[] = [];
  parts.push(rec.name.value ?? t.nameUnknown);
  if (rec.gender) parts.push(`${t.fGender} ${rec.gender}`);
  if (rec.category.value) parts.push(t.categories[rec.category.value]);
  if (rec.pregnancyMonth) parts.push(t.pregMonth(rec.pregnancyMonth));
  if (rec.infantAgeDays !== null) parts.push(t.days(rec.infantAgeDays));
  if (rec.childAgeMonths !== null) parts.push(t.months(rec.childAgeMonths));
  if (rec.ageYears !== null) parts.push(`${t.fAge} ${t.years(rec.ageYears)}`);
  let s = parts.join(', ') + '. ';
  const sym = displaySymptoms(rec.symptoms).map((x) => t.symptoms[x]);
  if (sym.length) s += sym.join(', ');
  if (rec.durationDays !== null) s += (sym.length ? ', ' : '') + t.sinceDays(rec.durationDays);
  if (sym.length || rec.durationDays !== null) s += '.';
  return s.trim();
}

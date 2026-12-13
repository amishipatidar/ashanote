import { SOURCES } from '../safety/dangerRules';
import type { SavedVisit } from './visits';

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function visitsToCsv(visits: SavedVisit[]): string {
  const header = [
    'visit_id',
    'recorded_at',
    'capture_mode',
    'language',
    'beneficiary_name',
    'category',
    'pregnancy_month',
    'age_years',
    'infant_age_days',
    'symptoms',
    'duration_days',
    'referral_flagged',
    'danger_signs_cited',
    'follow_up',
    'raw_transcript',
    'gender',
    'child_age_months',
  ];
  const rows = visits.map((v) => {
    const r = v.record;
    return [
      v.id,
      v.createdAt,
      v.sample ? 'sample' : v.demo ? 'demo' : 'live',
      v.lang,
      r.name.value ?? '',
      r.category.value ?? '',
      r.pregnancyMonth ?? '',
      r.ageYears ?? '',
      r.infantAgeDays ?? '',
      r.symptoms.join('; '),
      r.durationDays ?? '',
      v.flags.length > 0 ? 'YES' : 'NO',
      v.flags.map((f) => `${f.sign} (${SOURCES[f.source].short})`).join('; '),
      r.followUp ?? '',
      r.transcript,
      r.gender ?? '',
      r.childAgeMonths ?? '',
    ]
      .map(csvCell)
      .join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export function visitsToRchJson(visits: SavedVisit[]): string {
  const payload = {
    schema: 'ashanote.rch-export.v1',
    exported_at: new Date().toISOString(),
    disclaimer: 'Not a medical diagnosis. Checklist lookup against MoHFW MCP Card, HBNC 2014, and IMNCI guidelines.',
    count: visits.length,
    visits: visits.map((v) => ({
      visit_id: v.id,
      recorded_at: v.createdAt,
      capture_mode: v.sample ? 'sample' : v.demo ? 'demo' : 'live',
      language: v.lang,
      beneficiary: {
        name: v.record.name.value,
        gender: v.record.gender ?? null,
        category: v.record.category.value,
        age_years: v.record.ageYears,
        pregnancy_month: v.record.pregnancyMonth,
        infant_age_days: v.record.infantAgeDays,
        child_age_months: v.record.childAgeMonths,
      },
      symptoms: v.record.symptoms,
      duration_days: v.record.durationDays,
      referral_flagged: v.flags.length > 0,
      danger_signs: v.flags.map((f) => ({
        rule_id: f.ruleId,
        symptom: f.symptom,
        listed_sign: f.sign,
        source: SOURCES[f.source].title,
      })),
      follow_up: v.record.followUp,
      raw_transcript: v.record.transcript,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

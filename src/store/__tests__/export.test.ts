import { describe, expect, it } from 'vitest';
import { visitsToCsv, visitsToRchJson } from '../export';

describe('RCH / CSV export', () => {
  it('exports visits to valid RFC-4180 CSV with cited danger signs', () => {
    const visits = [
      {
        id: 'v-1',
        createdAt: '2026-11-30T10:00:00.000Z',
        lang: 'en' as const,
        demo: false,
        record: {
          name: { value: 'Sunita', confidence: 0.9 },
          gender: 'female',
          category: { value: 'pregnant' as const, confidence: 0.9 },
          ageYears: null,
          childAgeMonths: null,
          infantAgeDays: null,
          pregnancyMonth: 7,
          durationDays: 2,
          symptoms: ['swelling' as const, 'headache' as const],
          symptomConfidence: 0.95,
          followUp: 'Refer today',
          transcript: 'Sunita, 7 months pregnant, swelling and headache',
        },
        flags: [{ ruleId: 'preg-swelling', symptom: 'swelling' as const, sign: 'Swelling of face, hands or feet', source: 'MCP' as const }],
      },
    ];
    const csv = visitsToCsv(visits);
    expect(csv).toContain('visit_id,recorded_at,capture_mode');
    expect(csv).toContain('Sunita');
    expect(csv).toContain('YES');
    expect(csv).toContain('MCP Card');
    expect(csv.split('\n')[1].split(',').at(-2)).toBe('female');
    expect(JSON.parse(visitsToRchJson(visits)).visits[0].beneficiary.gender).toBe('female');
  });

  it('exports structured RCH JSON with schema and disclaimer', () => {
    const json = JSON.parse(visitsToRchJson([]));
    expect(json.schema).toBe('ashanote.rch-export.v1');
    expect(json.disclaimer).toContain('Not a medical diagnosis');
    expect(json.count).toBe(0);
  });
});

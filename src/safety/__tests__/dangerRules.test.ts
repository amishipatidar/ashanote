import { describe, expect, it } from 'vitest';
import { extract } from '../../nlu/extract';
import { DANGER_RULES, evaluateDanger, hasChecklist, SOURCES } from '../dangerRules';

describe('dangerRules', () => {
  it('cites a valid official source on every single rule', () => {
    expect(DANGER_RULES.length).toBeGreaterThan(15);
    for (const r of DANGER_RULES) {
      expect(SOURCES[r.source]).toBeDefined();
      expect(r.sign.length).toBeGreaterThan(3);
    }
  });

  it('flags MCP Card danger signs in pregnancy', () => {
    const rec = extract('Sunita ko saatwa mahina hai, aaj pair mein sujan aur sar dard bata rahi thi');
    const flags = evaluateDanger(rec);
    expect(flags.length).toBeGreaterThanOrEqual(2);
    expect(flags.every((f) => f.source === 'MCP')).toBe(true);
  });

  it('flags HBNC 2014 danger signs in newborn', () => {
    const rec = extract('पूजा की बच्ची 10 दिन की है, हथेली और तलवे पीले हैं');
    const flags = evaluateDanger(rec);
    expect(flags.map((f) => f.symptom)).toContain('jaundice');
    expect(flags[0].source).toBe('HBNC');
  });

  it('flags IMNCI general danger signs in child', () => {
    const rec = extract('Raju 2 saal ka hai, do din se dast aur baar baar ulti, kuch bhi nahi pee raha');
    const flags = evaluateDanger(rec);
    expect(flags.map((f) => f.symptom)).toEqual(expect.arrayContaining(['vomiting_severe', 'not_feeding']));
    expect(flags.every((f) => f.source === 'IMNCI')).toBe(true);
  });

  it('applies no checklist to elder / other categories', () => {
    expect(hasChecklist('elder')).toBe(false);
    expect(hasChecklist('other')).toBe(false);
    const rec = extract('Geeta dadi ko teen din se khansi aur sans mein taklif hai');
    expect(evaluateDanger(rec)).toEqual([]);
  });
});

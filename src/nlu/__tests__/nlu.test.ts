import { describe, expect, it } from 'vitest';
import { applyCorrection, classifyYesNo } from '../corrections';
import { extract, isMeaningful } from '../extract';
import { normalize } from '../normalize';

describe('normalize', () => {
  it('converts Hindi, Devanagari, Marathi, Tamil and English number words to digits', () => {
    expect(normalize('saatwa mahina tees saal').text).toBe('7 mahina 30 saal');
    expect(normalize('सातवां महीना दो दिन').text).toBe('7 महीना 2 दिन');
    expect(normalize('ஏழு மாதம்').text).toBe('7 மாதம்');
  });

  it('normalises Devanagari digits and nukta/chandrabindu', () => {
    expect(normalize('६ दिन').text).toBe('6 दिन');
  });
});

describe('extract', () => {
  it('extracts pregnant woman with swelling and headache in Hinglish', () => {
    const rec = extract('Sunita ko saatwa mahina hai, aaj pair mein sujan aur sar dard bata rahi thi');
    expect(rec.name.value).toBe('Sunita');
    expect(rec.category.value).toBe('pregnant');
    expect(rec.pregnancyMonth).toBe(7);
    expect(rec.symptoms).toEqual(expect.arrayContaining(['swelling', 'headache']));
  });

  it('extracts newborn age in days and feeding/lethargy symptoms', () => {
    const rec = extract('Rekha ka bachcha 6 din ka hai, doodh nahi pee raha aur sust hai');
    expect(rec.name.value).toBe('Rekha');
    expect(rec.category.value).toBe('newborn');
    expect(rec.infantAgeDays).toBe(6);
    expect(rec.symptoms).toEqual(expect.arrayContaining(['not_feeding', 'lethargic']));
  });

  it('respects negation on fever', () => {
    const rec = extract('Anita ko aathva mahina hai, bukhar nahi hai, bas thodi kamzori hai');
    expect(rec.symptoms).toContain('weakness');
    expect(rec.symptoms).not.toContain('fever');
  });

  it('marks filler utterances as not meaningful', () => {
    const rec = extract('हां वो ठीक है');
    expect(isMeaningful(rec)).toBe(false);
  });

  it('is deterministic: identical input always returns identical output', () => {
    const input = 'Kamla ko paanchva mahina hai, umar 28 saal, halka bukhar hai kal se';
    expect(extract(input)).toEqual(extract(input));
  });
});

describe('corrections & yes/no', () => {
  it('classifies Hindi, English, Marathi and Tamil yes/no', () => {
    expect(classifyYesNo('haan sahi hai').intent).toBe('yes');
    expect(classifyYesNo('नहीं, उम्र तीस साल है').intent).toBe('no');
    expect(classifyYesNo('शायद').intent).toBe('unknown');
    expect(classifyYesNo('இல்லை').intent).toBe('no');
    expect(classifyYesNo('sahi nahi hai').intent).toBe('no');
  });

  it('updates age without overwriting pregnancy month', () => {
    const base = extract('Kamla ko paanchva mahina hai, umar 28 saal, halka bukhar hai kal se');
    const res = applyCorrection(base, 'umar tees saal hai');
    expect(res.changed).toContain('age');
    expect(res.record.ageYears).toBe(30);
    expect(res.record.pregnancyMonth).toBe(5);
  });

  it('handles "X nahi, Y" month correction and symptom removal', () => {
    const base = extract('Sunita ko teesra mahina hai, sar dard aur bukhar hai');
    const m = applyCorrection(base, 'teesra mahina nahi, saatwa mahina');
    expect(m.record.pregnancyMonth).toBe(7);

    const s = applyCorrection(m.record, 'bukhar nahi hai');
    expect(s.record.symptoms).not.toContain('fever');
    expect(s.record.symptoms).toContain('headache');
  });
});

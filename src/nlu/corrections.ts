/**
 * Voice confirmation and correction handling. Deterministic.
 */
import { NO_WORDS, YES_WORDS } from './lexicon';
import { detectCategoryWords, extractName, extractNumbers, parseNameAnswer, scanSymptoms } from './extract';
import { normalize } from './normalize';
import type { SymptomId, VisitRecord } from './types';

export type YesNo = 'yes' | 'no' | 'unknown';

export interface YesNoResult {
  intent: YesNo;
  /** Text after the yes/no word, e.g. "nahi, naam Sunita Devi hai" -> "naam Sunita Devi hai" */
  remainder: string;
}

// Words that occur in plain confirmations such as “haan sahi hai” and “yes that's right”.
const CONFIRMATION_FILLERS = new Set(['hai', 'hain', 'है', 'हैं', 'आहे', 'ahe', 'that', 's', 'thats', 'it', 'is']);

export function classifyYesNo(text: string): YesNoResult {
  const n = normalize(text);
  for (let i = 0; i < Math.min(n.norm.length, 3); i++) {
    const t = n.norm[i];
    if (NO_WORDS.has(t)) return { intent: 'no', remainder: n.raw.slice(i + 1).join(' ') };
    if (YES_WORDS.has(t)) {
      // A qualified answer can contain a correction, even if it begins with “yes”.
      if (!n.norm.every((word) => YES_WORDS.has(word) || NO_WORDS.has(word) || CONFIRMATION_FILLERS.has(word))) {
        return { intent: 'unknown', remainder: text };
      }
      return { intent: n.norm.some((word) => NO_WORDS.has(word)) ? 'no' : 'yes', remainder: '' };
    }
  }
  return { intent: 'unknown', remainder: text };
}

export const EDIT_FIELDS = ['symptoms', 'name', 'gender', 'age', 'category', 'duration', 'pregnancyMonth'] as const;
export type EditField = typeof EDIT_FIELDS[number];

const fieldWords: Record<EditField, RegExp> = {
  symptoms: /^(?:symptoms?(?! duration)|lakshan|लक्षणे?|सिम्पटम्स|सिम्प्टम्स|அறிகுறிகள்)/i,
  name: /^(?:name|naam|नाम|नाव|பெயர்)/i,
  gender: /^(?:gender|ling|लिंग|जेंडर|பாலினம்)/i,
  age: /^(?:age|umar|umr|उम्र|उमर|वय|வயது)/i,
  category: /^(?:category|patient type|श्रेणी|वर्ग|प्रकार|வகை)/i,
  duration: /^(?:symptom duration|duration|since|कब से|अवधि|कालावधी|கால அளவு)/i,
  pregnancyMonth: /^(?:pregnancy month|month of pregnancy|गर्भावस्था का महीना|गर्भाचा महिना|கர்ப்ப மாதம்)/i,
};

export function fieldCommand(text: string): { field: EditField; value: string } | null {
  const words = normalize(text).raw.join(' ')
    .replace(/^(?:please )?(?:i (?:want|need|would like) to )?(?:(?:change|edit|correct|update) )?(?:(?:the|my|her|his|patient s|patient) )*/i, '')
    .replace(/ (?:is wrong|are wrong|is incorrect|are incorrect|please|बदलना है|बदलो|बदला|மாற்றவும்)$/i, '');
  for (const field of EDIT_FIELDS) {
    const match = fieldWords[field].exec(words);
    if (!match || (words.length !== match[0].length && words[match[0].length] !== ' ')) continue;
    const value = words.slice(match[0].length).trim().replace(/^(?:should be|is|to|as) +/i, '');
    return { field, value };
  }
  if (/^(?:male|female|non ?binary|transgender|पुरुष|महिला|स्त्री|ஆண்|பெண்)$/i.test(words)) {
    return { field: 'gender', value: words };
  }
  return null;
}

export function editField(rec: VisitRecord, field: Exclude<EditField, 'symptoms'>, value: string): VisitRecord | null {
  const text = normalize(value).text.replace(/^(20|30|40|50|60|70|80|90) ([1-9])(?= |$)/, (_, tens, ones) => String(Number(tens) + Number(ones)));
  if (!text || classifyYesNo(text).intent !== 'unknown' || fieldCommand(value)?.value === '') return null;
  if (field === 'name') {
    const name = parseNameAnswer(value);
    return name ? { ...rec, name: { value: name, confidence: 1 } } : null;
  }
  if (field === 'gender') {
    const gender = value.trim().replace(/[.!?।]+$/u, '').trim();
    return /^[\p{L}][\p{L}\p{M} '\u2019-]{0,59}$/u.test(gender) ? { ...rec, gender } : null;
  }
  if (field === 'category') {
    const category = /^(?:other|अन्य|इतर|மற்றவை|மற்றவர்|பிற)$/.test(text) ? 'other' : detectCategoryWords(text);
    return category ? { ...rec, category: { value: category, confidence: 1 } } : null;
  }
  if (/[-−]\s*\d|\d[.,]\d/.test(value)) return null;
  const numeric = text.match(/^(\d{1,3})(?: (.*))?$/);
  if (!numeric) return null;
  const n = Number(numeric[1]);
  const unit = (numeric[2] || '').replace(/ (?:old|hai|है|आहे)$/, '');
  const days = /^(?:days?|din|दिन|दिवस|நாட்கள்|நாள்)$/i.test(unit);
  const months = /^(?:months?|mahin[ae]|महीने?|महीना|महिने?|महिना|மாதம்|மாதங்கள்)$/i.test(unit);
  if (field === 'duration') return !unit || days ? { ...rec, durationDays: n } : null;
  if (field === 'pregnancyMonth') return (!unit || months) && n >= 1 && n <= 10 ? { ...rec, pregnancyMonth: n } : null;
  const age = { ...rec, ageYears: null, childAgeMonths: null, infantAgeDays: null };
  if (months) return { ...age, childAgeMonths: n };
  if (days) return { ...age, infantAgeDays: n };
  return (!unit || /^(?:years?|yrs?|saal|साल|वर्ष|वर्षे|ஆண்டு|ஆண்டுகள்)$/.test(unit)) && n < 120 ? { ...age, ageYears: n } : null;
}

/** In the symptom editor, a list replaces the old list; a removal keeps unrelated symptoms. */
export function editSpokenSymptoms(current: SymptomId[], text: string): SymptomId[] | null {
  const words = normalize(text).text;
  if (/^(?:none|no symptoms?|कोई लक्षण नहीं|koi lakshan nahi|लक्षणे नाहीत|அறிகுறிகள் இல்லை)$/.test(words)) return [];
  const replacement = words.match(/^(?:replace|change) (.+?) (?:with|to) (.+)$/);
  if (replacement) {
    const before = scanSymptoms(replacement[1]);
    const after = scanSymptoms(replacement[2]);
    if (!before.present.length || !after.present.length || before.negated.length || after.negated.length) return null;
    if (!before.present.every(id => current.includes(id))) return null;
    return [...new Set([...current.filter(id => !before.present.includes(id)), ...after.present])];
  }
  const { present, negated } = scanSymptoms(words);
  if (!present.length && !negated.length) return null;
  if (/^(?:remove|delete|clear) /.test(words)) {
    if (/\b(?:add|keep|except|but)\b/.test(words) || negated.length) return null;
    return current.filter(id => !present.includes(id));
  }
  if (/^add /.test(words)) return [...new Set([...current.filter(id => !negated.includes(id)), ...present])];
  return present.length ? present : current.filter(id => !negated.includes(id));
}

export type FieldKey = 'name' | 'category' | 'age' | 'pregnancyMonth' | 'durationDays' | 'infantAgeDays' | 'symptoms';

export interface CorrectionResult {
  record: VisitRecord;
  changed: FieldKey[];
}

/**
 * Apply a spoken correction such as:
 *   "umar tees saal hai"            -> age = 30
 *   "teesra mahina nahi, saatwa"    -> pregnancyMonth = 7
 *   "naam Sunita Devi hai"          -> name
 *   "bukhar nahi hai"               -> remove fever
 *   "ulti bhi ho rahi hai"          -> add vomiting
 */
export function applyCorrection(record: VisitRecord, utterance: string): CorrectionResult {
  const rec: VisitRecord = structuredClone(record);
  const changed = new Set<FieldKey>();

  // "X nahi, Y" -> prefer the part after the negation for value fields
  const whole = normalize(utterance);
  let focusText = whole.text;
  const negIdx = whole.norm.findIndex((t, i) => i > 0 && NO_WORDS.has(t));
  if (negIdx > 0 && negIdx < whole.norm.length - 1) {
    const after = whole.norm.slice(negIdx + 1).join(' ');
    if (/\d/.test(after) || detectCategoryWords(after)) focusText = after;
  }

  const name = extractName(whole);
  if (name.value && name.confidence >= 0.85 && name.value !== rec.name.value) {
    rec.name = { value: name.value, confidence: 0.95 };
    changed.add('name');
  }

  const cat = detectCategoryWords(focusText);
  if (cat && cat !== rec.category.value) {
    rec.category = { value: cat, confidence: 0.95 };
    changed.add('category');
  }

  const nums = extractNumbers(focusText, rec.category.value === 'child' || rec.category.value === 'newborn', rec.category.value === 'pregnant');
  if (nums.ageYears !== null && nums.ageYears !== rec.ageYears) {
    rec.ageYears = nums.ageYears;
    changed.add('age');
  }
  if (nums.pregnancyMonth !== null && nums.pregnancyMonth !== rec.pregnancyMonth && nums.ageYears === null) {
    rec.pregnancyMonth = nums.pregnancyMonth;
    changed.add('pregnancyMonth');
  }
  if (nums.infantAgeDays !== null && nums.infantAgeDays !== rec.infantAgeDays) {
    rec.infantAgeDays = nums.infantAgeDays;
    changed.add('infantAgeDays');
  }
  if (nums.durationDays !== null && nums.durationDays !== rec.durationDays) {
    rec.durationDays = nums.durationDays;
    changed.add('durationDays');
  }

  const scan = scanSymptoms(whole.text);
  const set = new Set(rec.symptoms);
  for (const s of scan.present) if (!set.has(s)) { set.add(s); changed.add('symptoms'); }
  for (const s of scan.negated) if (set.delete(s)) changed.add('symptoms');
  rec.symptoms = [...set];

  return { record: rec, changed: [...changed] };
}

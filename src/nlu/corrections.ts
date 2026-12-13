/**
 * Voice confirmation and correction handling. Deterministic.
 */
import { NO_WORDS, YES_WORDS } from './lexicon';
import { detectCategoryWords, extractName, extractNumbers, scanSymptoms } from './extract';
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

export function requestsSymptoms(text: string): boolean {
  return /^(?:(?:change|edit|correct) )?(?:the |my )?(?:symptoms?|lakshan|लक्षण|लक्षणे|அறிகுறிகள்)$/.test(normalize(text).text);
}

/** In the symptom editor, a list replaces the old list; a removal keeps unrelated symptoms. */
export function editSpokenSymptoms(current: SymptomId[], text: string): SymptomId[] | null {
  const words = normalize(text).text;
  if (/^(?:none|no symptoms?|कोई लक्षण नहीं|koi lakshan nahi|लक्षणे नाहीत|அறிகுறிகள் இல்லை)$/.test(words)) return [];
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

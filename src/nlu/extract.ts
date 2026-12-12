/**
 * Deterministic, rule-based extraction: transcript -> structured VisitRecord.
 * No network, no model, no randomness. Same input => same output.
 */
import { CATEGORY_PATTERNS, DAY, MONTH, NAME_STOP, NEGATION, NEGATION_BEFORE, POSS, SINCE, SYMPTOMS, WEEK, YEAR } from './lexicon';
import { normalize, type Normalized } from './normalize';
import { emptyRecord, type Category, type SymptomId, type VisitRecord } from './types';

function test(re: RegExp, text: string): boolean {
  re.lastIndex = 0;
  return re.test(text);
}

function anyMatch(res: RegExp[], text: string): boolean {
  return res.some((re) => test(re, text));
}

// ---------------- Symptoms ----------------

export interface SymptomScan {
  present: SymptomId[];
  negated: SymptomId[];
}

export function scanSymptoms(text: string): SymptomScan {
  const present = new Set<SymptomId>();
  const negated = new Set<SymptomId>();
  for (const def of SYMPTOMS) {
    let found = false;
    let neg = false;
    for (const re of def.patterns) {
      re.lastIndex = 0;
      for (const m of text.matchAll(new RegExp(re.source, 'g'))) {
        const start = m.index ?? 0;
        const end = start + m[0].length;
        if (!def.negationBuiltIn) {
          const after = text.slice(end, end + 30);
          const before = text.slice(Math.max(0, start - 12), start);
          if (NEGATION.test(after) || NEGATION_BEFORE.test(before)) {
            neg = true;
            continue;
          }
        }
        found = true;
        break;
      }
      if (found) break;
    }
    if (found) {
      present.add(def.id);
      def.implies?.forEach((s) => present.add(s));
    } else if (neg) {
      negated.add(def.id);
    }
  }
  // A more specific symptom subsumes the generic one only for display; keep both for rule matching.
  return { present: [...present], negated: [...negated].filter((s) => !present.has(s)) };
}

// ---------------- Category ----------------

export function detectCategoryWords(text: string): Exclude<Category, 'other'> | null {
  if (anyMatch(CATEGORY_PATTERNS.pregnant, text)) return 'pregnant';
  if (anyMatch(CATEGORY_PATTERNS.newborn, text)) return 'newborn';
  if (anyMatch(CATEGORY_PATTERNS.child, text)) return 'child';
  if (anyMatch(CATEGORY_PATTERNS.elder, text)) return 'elder';
  return null;
}

// ---------------- Numbers ----------------

interface Numbers {
  ageYears: number | null;
  childAgeMonths: number | null;
  infantAgeDays: number | null;
  pregnancyMonth: number | null;
  durationDays: number | null;
}

export function extractNumbers(text: string, hasChildWord: boolean, hasPregWord: boolean): Numbers {
  const out: Numbers = { ageYears: null, childAgeMonths: null, infantAgeDays: null, pregnancyMonth: null, durationDays: null };

  // Age in years
  const ageA = text.match(/(?:umar|umr|umra|age|aged|उम्र|उमर|वय|வயது|vayasu)\s*(?:hai|है|is|of|आहे)?\s*(\d{1,3})/);
  const ageB = text.match(new RegExp(`(\\d{1,3})\\s*${YEAR}`));
  const age = ageA ? Number(ageA[1]) : ageB ? Number(ageB[1]) : null;
  if (age !== null && age > 0 && age < 120) out.ageYears = age;

  // Months: child's age ("6 mahine ka bachcha") vs pregnancy month ("7 mahina hai")
  const childMonths = text.match(new RegExp(`(\\d{1,2})\\s*${MONTH}\\s*${POSS}(?![a-z])`));
  if (childMonths && hasChildWord && !hasPregWord) {
    out.childAgeMonths = Number(childMonths[1]);
  } else {
    const pm = text.match(new RegExp(`(\\d{1,2})\\s*${MONTH}`));
    if (pm) {
      const n = Number(pm[1]);
      if (n >= 1 && n <= 10) out.pregnancyMonth = n;
    }
  }

  // Days: infant age ("6 din ka") vs symptom duration ("2 din se")
  const dayRe = new RegExp(`(\\d{1,3})\\s*(${DAY})(\\s+\\S+)?`, 'g');
  for (const m of text.matchAll(dayRe)) {
    const n = Number(m[1]);
    const unit = m[2];
    const next = (m[3] ?? '').trim();
    const isPoss = new RegExp(`^${POSS}$`).test(next) || /(च[ाीे]|ांच)/.test(unit);
    const isSince = new RegExp(`^${SINCE}$`).test(next) || /पासून/.test(unit);
    if (isPoss && out.infantAgeDays === null) out.infantAgeDays = n;
    else if (isSince && out.durationDays === null) out.durationDays = n;
    else if (hasChildWord && out.infantAgeDays === null && !isSince) out.infantAgeDays = n;
    else if (out.durationDays === null) out.durationDays = n;
  }
  const wk = text.match(new RegExp(`(\\d{1,2})\\s*${WEEK}(\\s+\\S+)?`));
  if (wk) {
    const next = (wk[2] ?? '').trim();
    if (new RegExp(`^${POSS}$`).test(next) && hasChildWord && out.infantAgeDays === null) {
      out.infantAgeDays = Number(wk[1]) * 7;
    } else if (out.durationDays === null) {
      out.durationDays = Number(wk[1]) * 7;
    }
  }
  if (out.durationDays === null && /(?:^|\s)(kal se|कल से|कालपासून|since yesterday|நேற்று முதல்)/.test(text)) out.durationDays = 1;
  if (out.durationDays === null && /(?:^|\s)(parso se|परसों से)/.test(text)) out.durationDays = 2;
  return out;
}

// ---------------- Name ----------------

const PARTICLES = new Set(['ko', 'ki', 'ka', 'ke', 'ne', 'को', 'की', 'का', 'के', 'ने']);
const HONORIFICS = new Set([
  'ji', 'जी', 'tai', 'ताई', 'bai', 'बाई', 'devi', 'देवी', 'didi', 'दीदी', 'ben', 'बेन', 'amma', 'அம்மா',
  // kinship words used after a name: "Geeta dadi", "Ramesh dada", "Kamla mausi"
  'dadi', 'दादी', 'dada', 'दादा', 'nani', 'नानी', 'nana', 'नाना', 'chachi', 'चाची', 'mausi', 'मौसी', 'bua', 'बुआ', 'kaki', 'काकी', 'kaka', 'काका', 'aaji', 'आजी', 'paati', 'பாட்டி',
]);
const NAME_WORDS = new Set(['naam', 'name', 'नाम', 'नाव', 'नांव', 'பெயர்', 'peyar']);
const NAME_FILLERS = new Set(['hai', 'है', 'is', 'आहे', 'tha', 'था', 'thi', 'थी', 'mera', 'unka', 'uska', 'her', 'his']);

function looksLikeName(norm: string): boolean {
  if (norm.length < 2) return false;
  if (/\d/.test(norm)) return false;
  if (NAME_STOP.has(norm)) return false;
  if (PARTICLES.has(norm) || HONORIFICS.has(norm)) return false;
  if (detectCategoryWords(norm)) return false;
  if (scanSymptoms(norm).present.length) return false;
  return true;
}

function display(raw: string): string {
  return /^[a-z]/i.test(raw) ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : raw;
}

export function extractName(n: Normalized): { value: string | null; confidence: number } {
  const { raw, norm } = n;
  // 1. Explicit: "naam Sunita hai" / "Sunita naam ki"
  for (let i = 0; i < norm.length; i++) {
    if (!NAME_WORDS.has(norm[i])) continue;
    let j = i + 1;
    while (j < norm.length && NAME_FILLERS.has(norm[j])) j++;
    if (j < norm.length && looksLikeName(norm[j])) {
      const parts = [display(raw[j])];
      if (j + 1 < norm.length && (looksLikeName(norm[j + 1]) || HONORIFICS.has(norm[j + 1])) && !NAME_FILLERS.has(norm[j + 1])) {
        parts.push(display(raw[j + 1]));
      }
      return { value: parts.join(' '), confidence: 0.9 };
    }
    if (i > 0 && looksLikeName(norm[i - 1])) return { value: display(raw[i - 1]), confidence: 0.85 };
  }
  // 2. Particle: "Sunita ko ..." / "Meena ji ke ..."
  for (let i = 0; i < Math.min(norm.length - 1, 8); i++) {
    if (!looksLikeName(norm[i])) continue;
    const nxt = norm[i + 1];
    if (PARTICLES.has(nxt)) return { value: display(raw[i]), confidence: 0.75 };
    if (HONORIFICS.has(nxt)) return { value: display(raw[i]), confidence: 0.75 };
  }
  // 3. English: "visited Priya", "patient Priya", "Priya is 6 months pregnant"
  for (let i = 0; i < Math.min(norm.length - 1, 8); i++) {
    if (['visited', 'patient', 'met'].includes(norm[i]) && looksLikeName(norm[i + 1])) return { value: display(raw[i + 1]), confidence: 0.7 };
    if (looksLikeName(norm[i]) && /^[a-z]+$/.test(norm[i]) && ['is', 'has', 'aged'].includes(norm[i + 1]) && i <= 2)
      return { value: display(raw[i]), confidence: 0.65 };
  }
  // 4. Marathi / Tamil attached dative: "सुनीताला", "Sunitala", "சுனிதாவுக்கு"
  for (let i = 0; i < Math.min(norm.length, 3); i++) {
    const t = raw[i];
    const m = t.match(/^(.{2,}?)(ला|ना)$/) || t.match(/^(.{2,}?)(வுக்கு|க்கு|உக்கு)$/) || t.match(/^([A-Za-z]{3,}?)(la|kku)$/);
    if (m && looksLikeName(norm[i]) && looksLikeName(normalize(m[1]).text)) return { value: display(m[1]), confidence: 0.5 };
  }
  // 5. Sentence-initial name followed by a number: "Raju 2 saal ka hai"
  if (norm.length > 1 && looksLikeName(norm[0]) && /^\d+$/.test(norm[1])) return { value: display(raw[0]), confidence: 0.6 };
  return { value: null, confidence: 0 };
}

/** Parse a short answer to "What is her name?" */
export function parseNameAnswer(text: string): string | null {
  const n = normalize(text);
  const explicit = extractName(n);
  if (explicit.value && explicit.confidence >= 0.75) return explicit.value;
  const parts: string[] = [];
  for (let i = 0; i < n.norm.length && parts.length < 2; i++) {
    if (looksLikeName(n.norm[i]) && !NAME_FILLERS.has(n.norm[i])) parts.push(display(n.raw[i]));
    else if (parts.length) break;
  }
  return parts.length ? parts.join(' ') : null;
}

// ---------------- Follow-up ----------------

function extractFollowUp(text: string): string | null {
  const m = text.match(/(kal|parso|agle hafte|\d+\s*din baad|कल|परसों|अगले हफ्ते|\d+\s*दिन बाद)\s*(phir|dobara|फिर|दोबारा)\s*(\S+\s*){0,3}/);
  return m ? m[0].trim() : null;
}

// ---------------- Main ----------------

export function extract(transcript: string, recogniserConfidence = 1): VisitRecord {
  const n = normalize(transcript);
  const text = n.text;
  const rec = emptyRecord(transcript);

  const catWord = detectCategoryWords(text);
  const hasChild = anyMatch(CATEGORY_PATTERNS.child, text) || anyMatch(CATEGORY_PATTERNS.newborn, text);
  const hasPreg = anyMatch(CATEGORY_PATTERNS.pregnant, text);
  const nums = extractNumbers(text, hasChild, hasPreg);
  Object.assign(rec, nums);

  rec.category = { value: resolveCategory(catWord, nums), confidence: catWord ? 0.9 : nums.pregnancyMonth || nums.infantAgeDays ? 0.8 : 0.6 };
  if (!rec.category.value) rec.category.confidence = 0;

  const scan = scanSymptoms(text);
  rec.symptoms = scan.present;
  rec.symptomConfidence = recogniserConfidence;
  rec.name = extractName(n);
  rec.followUp = extractFollowUp(text);
  return rec;
}

export function resolveCategory(word: Exclude<Category, 'other'> | null, nums: Numbers): Category | null {
  if (word === 'pregnant') return 'pregnant';
  if (word === 'newborn') return 'newborn';
  if (nums.pregnancyMonth && word !== 'elder') return 'pregnant';
  if (word === 'child') {
    if (nums.infantAgeDays !== null && nums.infantAgeDays <= 28) return 'newborn';
    return 'child';
  }
  if (word === 'elder') return 'elder';
  if (nums.ageYears !== null && nums.ageYears >= 60) return 'elder';
  if (nums.ageYears !== null && nums.ageYears <= 12) return 'child';
  if (nums.ageYears !== null) return 'other';
  return null;
}

/** True if the utterance produced anything usable (used to detect noise / empty speech). */
export function isMeaningful(rec: VisitRecord): boolean {
  return Boolean(rec.name.value || rec.category.value || rec.symptoms.length || rec.pregnancyMonth);
}

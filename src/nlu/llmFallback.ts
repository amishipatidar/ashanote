/**
 * Optional, off-by-default Gemini NLU fallback for messy off-script speech.
 * Only called when the user explicitly enters a Gemini API key in Settings AND
 * our deterministic parser missed a field. Danger-sign rules always run locally.
 */
import { SYMPTOM_IDS, type Category, type SymptomId, type VisitRecord } from './types';

const VALID_CATS = new Set<Category>(['pregnant', 'newborn', 'child', 'elder', 'other']);
const VALID_SYMS = new Set<string>(SYMPTOM_IDS);

export async function enrichWithGemini(transcript: string, base: VisitRecord, apiKey: string): Promise<VisitRecord> {
  const key = apiKey.trim();
  if (!key || !transcript.trim()) return base;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const prompt = [
      'Extract structured fields from this Indian frontline health worker visit note.',
      `Allowed categories: pregnant, newborn, child, elder, other.`,
      `Allowed symptom IDs: ${SYMPTOM_IDS.join(', ')}.`,
      'Return JSON only: {"name": string|null, "category": string|null, "ageYears": number|null, "pregnancyMonth": number|null, "infantAgeDays": number|null, "durationDays": number|null, "symptoms": string[]}.',
      `Transcript: ${JSON.stringify(transcript)}`,
    ].join('\n');

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 },
        }),
      },
    );
    if (!res.ok) return base;
    const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    const out: VisitRecord = structuredClone(base);
    if (!out.name.value && typeof parsed.name === 'string' && parsed.name.trim()) {
      out.name = { value: parsed.name.trim(), confidence: 0.75 };
    }
    if (!out.category.value && typeof parsed.category === 'string' && VALID_CATS.has(parsed.category as Category)) {
      out.category = { value: parsed.category as Category, confidence: 0.75 };
    }
    if (out.ageYears === null && typeof parsed.ageYears === 'number' && parsed.ageYears > 0 && parsed.ageYears < 120) {
      out.ageYears = parsed.ageYears;
    }
    if (out.pregnancyMonth === null && typeof parsed.pregnancyMonth === 'number' && parsed.pregnancyMonth >= 1 && parsed.pregnancyMonth <= 10) {
      out.pregnancyMonth = parsed.pregnancyMonth;
    }
    if (out.infantAgeDays === null && typeof parsed.infantAgeDays === 'number' && parsed.infantAgeDays >= 0 && parsed.infantAgeDays <= 365) {
      out.infantAgeDays = parsed.infantAgeDays;
    }
    if (out.durationDays === null && typeof parsed.durationDays === 'number' && parsed.durationDays >= 0 && parsed.durationDays <= 365) {
      out.durationDays = parsed.durationDays;
    }
    if (Array.isArray(parsed.symptoms)) {
      const merged = new Set<SymptomId>(out.symptoms);
      for (const s of parsed.symptoms) {
        if (typeof s === 'string' && VALID_SYMS.has(s)) merged.add(s as SymptomId);
      }
      out.symptoms = [...merged];
    }
    return out;
  } catch {
    return base;
  } finally {
    clearTimeout(timer);
  }
}

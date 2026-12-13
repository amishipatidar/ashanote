export type Lang = 'hi' | 'en' | 'mr' | 'ta';

export type Category = 'pregnant' | 'newborn' | 'child' | 'elder' | 'other';

export const SYMPTOM_IDS = [
  'swelling',
  'headache',
  'blurred_vision',
  'dizziness',
  'bleeding',
  'convulsions',
  'fever',
  'high_fever',
  'body_cold',
  'breathing_difficulty',
  'not_feeding',
  'vomiting',
  'vomiting_severe',
  'lethargic',
  'reduced_movement',
  'abdominal_pain',
  'water_leaking',
  'jaundice',
  'umbilical_or_eye_pus',
  'cough',
  'diarrhoea',
  'chest_pain',
  'weakness',
] as const;

export type SymptomId = (typeof SYMPTOM_IDS)[number];

export interface Field<T> {
  value: T | null;
  /** 0..1 — how sure the parser is about this value. */
  confidence: number;
}

export interface VisitRecord {
  name: Field<string>;
  gender?: string;
  category: Field<Category>;
  ageYears: number | null;
  childAgeMonths: number | null;
  infantAgeDays: number | null;
  pregnancyMonth: number | null;
  durationDays: number | null;
  symptoms: SymptomId[];
  /** Confidence of the speech recogniser for the utterance(s) the symptoms came from. 1 = typed/tapped/demo. */
  symptomConfidence: number;
  followUp: string | null;
  transcript: string;
}

export function emptyRecord(transcript = ''): VisitRecord {
  return {
    name: { value: null, confidence: 0 },
    category: { value: null, confidence: 0 },
    ageYears: null,
    childAgeMonths: null,
    infantAgeDays: null,
    pregnancyMonth: null,
    durationDays: null,
    symptoms: [],
    symptomConfidence: 1,
    followUp: null,
    transcript,
  };
}

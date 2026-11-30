/**
 * Danger-sign checklist.
 *
 * Every rule maps a symptom reported by the ASHA to a danger sign that is LISTED in an
 * official Government of India publication. This is a checklist lookup, NOT a diagnosis,
 * and it has NOT been clinically validated. See docs/danger-signs.md.
 */
import type { Category, SymptomId, VisitRecord } from '../nlu/types';

export type SourceId = 'MCP' | 'HBNC' | 'IMNCI';

export interface Source {
  id: SourceId;
  short: string;
  title: string;
  publisher: string;
  section: string;
}

export const SOURCES: Record<SourceId, Source> = {
  MCP: {
    id: 'MCP',
    short: 'MCP Card',
    title: 'Mother and Child Protection Card (MCP Card)',
    publisher: 'Ministry of Health & Family Welfare and Ministry of Women & Child Development, Government of India',
    section: 'Danger signs during pregnancy',
  },
  HBNC: {
    id: 'HBNC',
    short: 'HBNC Guidelines 2014',
    title: 'Home Based Newborn Care — Operational Guidelines (Revised 2014)',
    publisher: 'Ministry of Health & Family Welfare, Government of India (National Health Mission)',
    section: 'Danger signs in the newborn requiring referral',
  },
  IMNCI: {
    id: 'IMNCI',
    short: 'IMNCI',
    title: 'Integrated Management of Neonatal and Childhood Illness (IMNCI)',
    publisher: 'Ministry of Health & Family Welfare, Government of India (adaptation of WHO IMCI)',
    section: 'General danger signs, child aged 2 months up to 5 years; cough or difficult breathing',
  },
};

export interface DangerRule {
  id: string;
  category: Category;
  symptom: SymptomId;
  /** The danger sign as worded (paraphrased) in the source. */
  sign: string;
  source: SourceId;
}

export const DANGER_RULES: DangerRule[] = [
  // ---- Pregnancy: MCP Card ----
  { id: 'preg-bleeding', category: 'pregnant', symptom: 'bleeding', sign: 'Vaginal bleeding', source: 'MCP' },
  { id: 'preg-convulsions', category: 'pregnant', symptom: 'convulsions', sign: 'Convulsions / fits', source: 'MCP' },
  { id: 'preg-headache', category: 'pregnant', symptom: 'headache', sign: 'Severe headache', source: 'MCP' },
  { id: 'preg-vision', category: 'pregnant', symptom: 'blurred_vision', sign: 'Blurring of vision', source: 'MCP' },
  { id: 'preg-swelling', category: 'pregnant', symptom: 'swelling', sign: 'Swelling of face, hands or feet', source: 'MCP' },
  { id: 'preg-movement', category: 'pregnant', symptom: 'reduced_movement', sign: 'Reduced or absent fetal movements', source: 'MCP' },
  { id: 'preg-fever', category: 'pregnant', symptom: 'high_fever', sign: 'High fever', source: 'MCP' },
  { id: 'preg-abdomen', category: 'pregnant', symptom: 'abdominal_pain', sign: 'Severe abdominal pain', source: 'MCP' },
  { id: 'preg-water', category: 'pregnant', symptom: 'water_leaking', sign: 'Leaking of watery fluid from the vagina', source: 'MCP' },
  { id: 'preg-vomiting', category: 'pregnant', symptom: 'vomiting_severe', sign: 'Excessive vomiting', source: 'MCP' },

  // ---- Newborn (0–28 days): HBNC 2014 ----
  { id: 'nb-feeding', category: 'newborn', symptom: 'not_feeding', sign: 'Not feeding / not sucking well', source: 'HBNC' },
  { id: 'nb-breathing', category: 'newborn', symptom: 'breathing_difficulty', sign: 'Fast breathing or chest indrawing', source: 'HBNC' },
  { id: 'nb-cold', category: 'newborn', symptom: 'body_cold', sign: 'Cold to touch (hypothermia)', source: 'HBNC' },
  { id: 'nb-fever', category: 'newborn', symptom: 'fever', sign: 'Fever / feels hot', source: 'HBNC' },
  { id: 'nb-convulsions', category: 'newborn', symptom: 'convulsions', sign: 'Convulsions / fits', source: 'HBNC' },
  { id: 'nb-lethargic', category: 'newborn', symptom: 'lethargic', sign: 'Lethargic / unresponsive', source: 'HBNC' },
  { id: 'nb-movement', category: 'newborn', symptom: 'reduced_movement', sign: 'Movement absent or reduced', source: 'HBNC' },
  { id: 'nb-jaundice', category: 'newborn', symptom: 'jaundice', sign: 'Yellow palms and soles (jaundice)', source: 'HBNC' },
  { id: 'nb-pus', category: 'newborn', symptom: 'umbilical_or_eye_pus', sign: 'Pus or redness at umbilicus, or pus from eyes', source: 'HBNC' },
  { id: 'nb-bleeding', category: 'newborn', symptom: 'bleeding', sign: 'Bleeding from any site', source: 'HBNC' },

  // ---- Child (2 months – 5 years): IMNCI ----
  { id: 'ch-drink', category: 'child', symptom: 'not_feeding', sign: 'Not able to drink or breastfeed', source: 'IMNCI' },
  { id: 'ch-vomit', category: 'child', symptom: 'vomiting_severe', sign: 'Vomits everything', source: 'IMNCI' },
  { id: 'ch-convulsions', category: 'child', symptom: 'convulsions', sign: 'Convulsions', source: 'IMNCI' },
  { id: 'ch-lethargic', category: 'child', symptom: 'lethargic', sign: 'Lethargic or unconscious', source: 'IMNCI' },
  { id: 'ch-breathing', category: 'child', symptom: 'breathing_difficulty', sign: 'Chest indrawing / difficult breathing', source: 'IMNCI' },

  // Elder / other: intentionally no rules — we did not find an equivalent official ASHA checklist.
];

export interface DangerFlag {
  ruleId: string;
  symptom: SymptomId;
  sign: string;
  source: SourceId;
}

/** Categories for which the app has an official checklist. */
export function hasChecklist(category: Category | null): boolean {
  return category === 'pregnant' || category === 'newborn' || category === 'child';
}

export function evaluateDanger(record: VisitRecord): DangerFlag[] {
  const cat = record.category.value;
  if (!cat) return [];
  const have = new Set(record.symptoms);
  return DANGER_RULES.filter((r) => r.category === cat && have.has(r.symptom)).map((r) => ({
    ruleId: r.id,
    symptom: r.symptom,
    sign: r.sign,
    source: r.source,
  }));
}

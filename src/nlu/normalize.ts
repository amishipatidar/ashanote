/**
 * Text normalisation for code-mixed Hindi / Marathi / Tamil / English speech transcripts.
 * Deterministic: the same input string always produces the same output.
 */

const PUNCT = /[।॥,.!?;:"“”‘’'()[\]{}\-–—/\\|*_]+/g;

/** Canonical key for romanised words: collapses long vowels and common spelling swaps. */
export function canon(tok: string): string {
  return tok
    .toLowerCase()
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/ii+/g, 'i')
    .replace(/oo+/g, 'u')
    .replace(/uu+/g, 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ph/g, 'f');
}

const ROMAN_NUMBERS: Record<string, number> = {};
function addRoman(n: number, ...words: string[]) {
  for (const w of words) ROMAN_NUMBERS[canon(w)] = n;
}
addRoman(1, 'ek', 'one', 'pehla', 'pahla', 'pahila', 'pehli', 'pahli', 'first');
addRoman(2, 'do', 'don', 'two', 'dusra', 'doosra', 'dusri', 'doosri', 'dusre', 'doosre', 'dusara', 'second');
addRoman(3, 'teen', 'three', 'teesra', 'tisra', 'teesri', 'teesre', 'tisara', 'third');
addRoman(4, 'char', 'chaar', 'four', 'chautha', 'chauthi', 'chauthe', 'fourth');
addRoman(5, 'paanch', 'panch', 'pach', 'five', 'paanchva', 'panchva', 'paanchvan', 'paanchvi', 'paanchve', 'pachva', 'fifth');
addRoman(6, 'chhe', 'che', 'chhah', 'chah', 'saha', 'six', 'chhatha', 'chhata', 'chhatva', 'chhathi', 'chhate', 'sahava', 'sixth');
addRoman(7, 'saat', 'sat', 'seven', 'saatva', 'saatwa', 'satva', 'satwa', 'saatvan', 'saatwan', 'saatvi', 'saatwi', 'saatve', 'saatwe', 'seventh');
addRoman(8, 'aath', 'eight', 'aathva', 'aathwa', 'athva', 'aathvan', 'aathwan', 'aathvi', 'aathve', 'eighth');
addRoman(9, 'nau', 'nine', 'nauva', 'nauwa', 'nauvan', 'nauvi', 'nauve', 'navva', 'ninth');
addRoman(10, 'das', 'daha', 'ten', 'dasva', 'dasvan', 'dasvi', 'dasve', 'tenth');
addRoman(11, 'gyarah', 'eleven');
addRoman(12, 'barah', 'twelve');
addRoman(13, 'terah', 'thirteen');
addRoman(14, 'chaudah', 'fourteen');
addRoman(15, 'pandrah', 'fifteen');
addRoman(16, 'solah', 'sixteen');
addRoman(17, 'satrah', 'seventeen');
addRoman(18, 'atharah', 'eighteen');
addRoman(19, 'unnis', 'nineteen');
addRoman(20, 'bees', 'twenty');
addRoman(21, 'ikkis');
addRoman(22, 'bais', 'baees');
addRoman(23, 'teis', 'teyees');
addRoman(24, 'chaubis', 'chaubees');
addRoman(25, 'pachis', 'pachchees', 'pachees');
addRoman(26, 'chhabbis', 'chabbis', 'chhabbees');
addRoman(27, 'sattais', 'sattaees');
addRoman(28, 'atthais', 'atthaees', 'athais');
addRoman(29, 'untis', 'untees');
addRoman(30, 'tees', 'tis', 'thirty');
addRoman(35, 'paintis', 'paintees');
addRoman(40, 'chalis', 'chaalees', 'forty');
addRoman(45, 'paintalis', 'paintalees');
addRoman(50, 'pachas', 'pachaas', 'fifty');
addRoman(55, 'pachpan');
addRoman(65, 'painsath');
addRoman(70, 'sattar', 'seventy');
addRoman(75, 'pachhattar');
addRoman(80, 'assi', 'eighty');

const INDIC_NUMBERS: Record<string, number> = {};
function addIndic(n: number, ...words: string[]) {
  for (const w of words) INDIC_NUMBERS[w] = n;
}
// Devanagari (Hindi + Marathi), after nukta/chandrabindu normalisation
addIndic(1, 'एक', 'पहला', 'पहली', 'पहले', 'पहिला', 'पहिली');
addIndic(2, 'दो', 'दोन', 'दूसरा', 'दूसरी', 'दूसरे', 'दुसरा', 'दुसरी', 'दुसरे');
addIndic(3, 'तीन', 'तीसरा', 'तीसरी', 'तीसरे', 'तिसरा', 'तिसरी', 'तिसरे');
addIndic(4, 'चार', 'चौथा', 'चौथी', 'चौथे');
addIndic(5, 'पांच', 'पाच', 'पांचवां', 'पांचवा', 'पांचवीं', 'पांचवें', 'पांचवे', 'पाचवा', 'पाचवी', 'पाचवे');
addIndic(6, 'छह', 'छः', 'छे', 'सहा', 'छठा', 'छठी', 'छठे', 'सहावा', 'सहावी', 'सहावे');
addIndic(7, 'सात', 'सातवां', 'सातवा', 'सातवीं', 'सातवी', 'सातवें', 'सातवे');
addIndic(8, 'आठ', 'आठवां', 'आठवा', 'आठवीं', 'आठवी', 'आठवें', 'आठवे');
addIndic(9, 'नौ', 'नऊ', 'नौवां', 'नौवा', 'नौवें', 'नौवे', 'नववा', 'नववी', 'नववे');
addIndic(10, 'दस', 'दहा', 'दसवां', 'दसवा', 'दहावा');
addIndic(11, 'ग्यारह', 'अकरा');
addIndic(12, 'बारह', 'बारा');
addIndic(13, 'तेरह', 'तेरा');
addIndic(14, 'चौदह', 'चौदा');
addIndic(15, 'पंद्रह', 'पंधरा');
addIndic(16, 'सोलह', 'सोळा');
addIndic(17, 'सत्रह', 'सतरा');
addIndic(18, 'अठारह', 'अठरा');
addIndic(19, 'उन्नीस', 'एकोणीस');
addIndic(20, 'बीस', 'वीस');
addIndic(21, 'इक्कीस', 'एकवीस');
addIndic(22, 'बाईस', 'बावीस');
addIndic(23, 'तेईस', 'तेवीस');
addIndic(24, 'चौबीस', 'चोवीस');
addIndic(25, 'पच्चीस', 'पंचवीस');
addIndic(26, 'छब्बीस', 'सव्वीस');
addIndic(27, 'सत्ताईस', 'सत्तावीस');
addIndic(28, 'अट्ठाईस', 'अठ्ठावीस');
addIndic(29, 'उनतीस', 'एकोणतीस');
addIndic(30, 'तीस');
addIndic(35, 'पैंतीस', 'पस्तीस');
addIndic(40, 'चालीस', 'चाळीस');
addIndic(45, 'पैंतालीस', 'पंचेचाळीस');
addIndic(50, 'पचास', 'पन्नास');
addIndic(55, 'पचपन');
addIndic(60, 'साठ');
addIndic(65, 'पैंसठ', 'पासष्ट');
addIndic(70, 'सत्तर');
addIndic(75, 'पचहत्तर', 'पंचाहत्तर');
addIndic(80, 'अस्सी', 'ऐंशी');
// Tamil
addIndic(1, 'ஒன்று', 'ஒரு', 'முதல்');
addIndic(2, 'இரண்டு', 'ரெண்டு', 'இரண்டாவது');
addIndic(3, 'மூன்று', 'மூணு', 'மூன்றாவது');
addIndic(4, 'நான்கு', 'நாலு', 'நான்காவது');
addIndic(5, 'ஐந்து', 'அஞ்சு', 'ஐந்தாவது');
addIndic(6, 'ஆறு', 'ஆறாவது');
addIndic(7, 'ஏழு', 'ஏழாவது');
addIndic(8, 'எட்டு', 'எட்டாவது');
addIndic(9, 'ஒன்பது', 'ஒன்பதாவது');
addIndic(10, 'பத்து');

const ORDINAL_SUFFIX = /^(\d{1,3})(st|nd|rd|th|va|wa|van|wan|vi|wi|ve|we|वां|वा|वीं|वी|वें|वे|ला|री|था|ठा|ாவது)$/;

/** Split into tokens, replacing punctuation with spaces. Keeps original casing. */
export function rawTokens(input: string): string[] {
  return input
    .normalize('NFC')
    .replace(PUNCT, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Normalise a single token: lowercase, strip nukta/chandrabindu, number words -> digits. */
export function normToken(tok: string): string {
  let t = tok.toLowerCase();
  t = t.replace(/\u093C/g, '').replace(/\u0901/g, '\u0902'); // nukta, chandrabindu -> anusvara
  t = t.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  const ord = t.match(ORDINAL_SUFFIX);
  if (ord) return ord[1];
  if (/^[a-z]+$/.test(t)) {
    const n = ROMAN_NUMBERS[canon(t)];
    if (n !== undefined) return String(n);
    return t;
  }
  const n = INDIC_NUMBERS[t];
  if (n !== undefined) return String(n);
  return t;
}

export interface Normalized {
  raw: string[];
  norm: string[];
  text: string;
}

export function normalize(input: string): Normalized {
  const raw = rawTokens(input);
  const norm = raw.map(normToken);
  return { raw, norm, text: norm.join(' ') };
}

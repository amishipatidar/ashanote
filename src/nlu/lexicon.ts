/**
 * Lexicon: spoken variants for symptoms and categories in romanised Hindi/Marathi,
 * Devanagari, Tamil and English. All matching is deterministic regex.
 *
 * R(...) — romanised Hindi/Marathi words, passed through `fuzz` so that common
 *          spelling variants match (aa/a, ee/i, oo/u, w/v, z/j, optional aspirate h).
 * E(...) — English, exact (no fuzzing).
 * D(...) — Indic script (Devanagari / Tamil), raw regex.
 */
import type { Category, SymptomId } from './types';

/** Turn a romanised pattern into a spelling-tolerant regex source. */
export function fuzz(p: string): string {
  let out = '';
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    const prev = p[i - 1];
    if (c === '\\') {
      out += c + (p[i + 1] ?? '');
      i++;
      continue;
    }
    if (c === '[') {
      const end = p.indexOf(']', i);
      out += p.slice(i, end + 1);
      i = end;
      continue;
    }
    switch (c) {
      case 'a':
        out += 'a+';
        while (p[i + 1] === 'a') i++;
        break;
      case 'i':
      case 'e':
        out += '[ie]+';
        while (p[i + 1] === 'i' || p[i + 1] === 'e') i++;
        break;
      case 'u':
      case 'o':
        out += '[uo]+';
        while (p[i + 1] === 'u' || p[i + 1] === 'o') i++;
        break;
      case 'v':
      case 'w':
        out += '[vw]';
        break;
      case 'z':
      case 'j':
        out += '[zj]';
        break;
      case 'h':
        out += prev && /[kgcjtdpbsr]/.test(prev) ? 'h?' : 'h';
        break;
      case ' ':
        out += '\\s*';
        break;
      default:
        out += c;
    }
  }
  return out;
}

const bound = (src: string) => `(?<![a-z])(?:${src})(?![a-z])`;
export const R = (...alts: string[]) => new RegExp(bound(alts.map(fuzz).join('|')), 'g');
export const E = (...alts: string[]) => new RegExp(bound(alts.join('|')), 'g');
export const D = (...alts: string[]) => new RegExp(alts.join('|'), 'g');

export interface SymptomDef {
  id: SymptomId;
  patterns: RegExp[];
  /** Pattern already encodes a negation ("not feeding"); skip the generic negation check. */
  negationBuiltIn?: boolean;
  implies?: SymptomId[];
}

export const SYMPTOMS: SymptomDef[] = [
  {
    id: 'swelling',
    patterns: [
      R('suj\\w*', 'soj\\w*', 'sozish'),
      E('swelling', 'swollen', 'oedema', 'edema'),
      D('सूजन', 'सुजन', 'सूज', 'सुज', 'வீக்கம்', 'வீங்கி'),
    ],
  },
  {
    id: 'headache',
    patterns: [
      R('(sar|sir|sr) (m\\w* )?(dard|dukh\\w*)', 'dok\\w* dukh\\w*', 'thalai ?vali'),
      E('headache', 'head ?ache', 'head pain', 'head (is )?hurt\\w*', 'pain in (the )?head'),
      D('(सिर|सर)\\s*(में\\s*)?(दर्द|दुख)', 'डोक[ेंं]\\s*दुख', 'डोकेदुखी', 'தலை\\s*வலி', 'தலைவலி'),
    ],
  },
  {
    id: 'blurred_vision',
    patterns: [
      R('dhundh\\w*', 'dhundl\\w*', 'dikhai (nahi|kam)', 'andhuk'),
      E('blur\\w*', 'blurred vision'),
      D('धुंधल', 'दिखाई\\s*(नहीं|कम)', 'अंधेरा', 'अंधुक', 'धूसर', 'மங்கல', 'பார்வை\\s*மங்க'),
    ],
  },
  {
    id: 'dizziness',
    patterns: [R('chakkar\\w*'), E('dizz\\w*', 'giddy', 'giddiness'), D('चक्कर', 'தலைச்சுற்ற', 'தலை\\s*சுற்ற')],
  },
  {
    id: 'bleeding',
    patterns: [
      R('khun(?!\\s*(ki|ka|ke)\\s*kami)', 'rakt ?srav\\w*', 'rakt ja\\w*'),
      E('bleed\\w*', 'blood(?! ?pressure)', 'spotting', 'ha?emorrhage'),
      D('खून(?!\\s*की\\s*कमी)', 'रक्तस्राव', 'रक्तस्त्राव', 'रक्त\\s*जा', 'ரத்தப்போக்கு', 'இரத்தப்போக்கு', 'ரத்தம்', 'இரத்தம்'),
    ],
  },
  {
    id: 'convulsions',
    patterns: [
      R('daura', 'daure', 'dora', 'dore', 'jhatk\\w*', 'mirgi', 'akdi', 'fefr\\w*'),
      E('fits?', 'convuls\\w*', 'seizures?'),
      D('दौरा', 'दौरे', 'झटक', 'मिर्गी', 'आकडी', 'फेफर', 'வலிப்பு'),
    ],
  },
  {
    id: 'high_fever',
    implies: ['fever'],
    patterns: [
      R(
        '(tej|bahut|bohot|jyada|bhari|khup|high)\\s+(bukhar|fever|taap|jvar)',
        '(bukhar|fever|taap)\\s+(bahut\\s+|bohot\\s+)?(tej|jyada|high)',
        '10[2-6]',
      ),
      E('high fever', 'very high temperature'),
      D(
        '(तेज|बहुत|ज्यादा|जास्त|खूप|भारी)\\s*(बुखार|ताप)',
        '(बुखार|ताप)\\s*(बहुत\\s*)?(तेज|ज्यादा|जास्त)',
        'அதிக\\s*காய்ச்சல்',
        'கடுமையான\\s*காய்ச்சல்',
        'காய்ச்சல்\\s*அதிக',
      ),
    ],
  },
  {
    id: 'fever',
    patterns: [
      R('bukhar', 'bukar', 'jvar', 'kaychal', 'kaichal', 'taap'),
      E('fever\\w*', 'temperature'),
      D('बुखार', 'ताप', 'ज्वर', 'காய்ச்சல்', 'ஜுரம்', 'ஜூரம்'),
    ],
  },
  {
    id: 'body_cold',
    patterns: [
      R('thanda', 'thandi', 'thande', 'gar pad\\w*'),
      E('cold to touch', '(body|baby|feet|hands) (is |are )?(very )?cold', '(feeling|feels) (very )?cold', 'hypotherm\\w*'),
      D('ठंडा', 'ठंडी', 'ठंडे', 'गार\\s*पड', 'थंड\\s*पड', 'குளிர்ந்து', 'சில்லிட்டு'),
    ],
  },
  {
    id: 'breathing_difficulty',
    patterns: [
      R(
        'sans.{0,25}(taklif|dikkat|pareshan\\w*|problem|phul\\w*|tej|jaldi|ruk\\w*)',
        'sans\\s+nahi\\s+le',
        'pasli chal\\w*',
        'hanf\\w*',
        'dhap',
      ),
      E(
        'breath\\w*.{0,20}(difficult\\w*|problem|fast|hard|trouble|short)',
        '(difficult\\w*|trouble|problem|short\\w*|hard) (in |of |to )?breath\\w*',
        "(can't|can t|cannot|unable to|struggl\\w* to) breath\\w*",
        'short of breath',
        'fast breathing',
        'chest indrawing',
        'breathless\\w*',
      ),
      D(
        'सांस.{0,25}(तकलीफ|दिक्कत|परेशानी|फूल|तेज|रुक)',
        'सांस\\s*नहीं\\s*ले',
        'श्वास.{0,25}(त्रास|अडचण|घेण्यास)',
        'धाप',
        'पसली\\s*चल',
        'மூச்சு.{0,15}(திணறல்|சிரமம்|கஷ்டம்)',
        'மூச்சுத்\\s*திணறல்',
      ),
    ],
  },
  {
    id: 'not_feeding',
    negationBuiltIn: true,
    patterns: [
      R(
        '(dudh|feed\\w*|stan ?pan|chus\\w*|pi|pani)(?![a-z])(\\s+\\w+){0,3}\\s+(nahi|nahin|nhi|nai|band|kam)',
        '(feed|pi|chus)\\w*\\s+(nahi|nhi)',
        '(nahi|nhi)\\s+(pi|chus|feed|kha)\\w*',
      ),
      E(
        '(not|unable to|refus\\w*|stopped|not able to|isnt|isn t) (feed\\w*|drink\\w*|breast ?feed\\w*|suck\\w*|eat\\w*)',
        '(feed\\w*|drink\\w*|suck\\w*) poorly',
      ),
      D(
        '(दूध|स्तनपान|फीड|पानी|पाणी)(\\s+\\S+){0,3}\\s+(नहीं|नही|नाही|बंद|कम)',
        '(पी|चूस|पित)\\S*\\s+(नहीं|नही|नाही)',
        '(नहीं|नही)\\s+(पी|चूस)',
        '(பால்|தாய்ப்பால்).{0,15}(குடிக்கவில்லை|குடிக்க\\s*மாட்ட|குடிக்கல)',
      ),
    ],
  },
  {
    id: 'vomiting_severe',
    implies: ['vomiting'],
    patterns: [
      R(
        '(sab|sabkuch|har ?chiz|kuch ?bhi|bar ?bar|bahut|jyada|lagatar|khup|satat)\\s+(\\w+\\s+){0,2}(ult\\w*|ulat\\w*|vomit\\w*)',
        '(ult\\w*|vomit\\w*)\\s+(\\w+\\s+){0,2}(bar ?bar|bahut|ruk ?nahi|band ?nahi|lagatar)',
      ),
      E('(vomit\\w*|throw\\w* up) (everything|non ?stop|continuously)', '(repeated|continuous|severe|excessive)\\w* vomit\\w*', "can't keep anything down"),
      D(
        '(सब|बार\\s*बार|बहुत|ज्यादा|लगातार|सारख्या|खूप|सतत)(\\s+\\S+){0,2}\\s*(उल्टी|उलटी|उलट्या)',
        '(उल्टी|उलटी|उलट्या)(\\s+\\S+){0,2}\\s*(बार\\s*बार|बहुत|रुक\\s*नहीं|बंद\\s*नहीं|थांबत\\s*नाही)',
        '(எல்லாம்|அடிக்கடி|நிறைய).{0,10}வாந்தி',
        'வாந்தி.{0,10}(அடிக்கடி|நிற்கவில்லை)',
      ),
    ],
  },
  {
    id: 'vomiting',
    patterns: [R('ulti', 'ulat\\w*', 'vanti'), E('vomit\\w*', 'throwing up'), D('उल्टी', 'उलटी', 'उलट्या', 'வாந்தி')],
  },
  {
    id: 'lethargic',
    patterns: [
      R('sust\\w*', 'behosh\\w*', 'hosh\\s+nahi', 'jag\\s+nahi', 'malul'),
      E('letharg\\w*', 'unconscious', 'drowsy', 'limp', 'not responding', 'unresponsive'),
      D('सुस्त', 'बेहोश', 'होश\\s*नहीं', 'जाग\\s*नहीं', 'मलूल', 'ग्लानी', 'शुद्ध\\s*नाही', 'மயக்க', 'சுயநினைவு\\s*இல்லை'),
    ],
  },
  {
    id: 'reduced_movement',
    negationBuiltIn: true,
    patterns: [
      R(
        '(hil\\w*|harkat|halchal|move\\w*|kick\\w*)(?![a-z])(\\s+\\w+){0,2}\\s+(nahi|nahin|nai|kam|band)',
        'kam\\s+(hil|harkat|halchal|move)\\w*',
      ),
      E('(less|reduced|no|decreased|not) (fetal |foetal |baby )?(movements?|moving|kicks?|kicking)', 'not moving'),
      D(
        '(हिल|हलचल|हरकत|हालचाल|हलत)\\S*(\\s+\\S+){0,2}\\s+(नहीं|नही|कम|बंद|नाही)',
        '(कम|बंद)\\s*(हिल|हलचल)',
        'हालचाल\\s*कमी',
        'அசைவு.{0,10}(குறைவு|இல்லை)',
        'அசையவில்லை',
      ),
    ],
  },
  {
    id: 'abdominal_pain',
    patterns: [
      R('(pet|pait|pot|stomach|tummy)\\s+(m\\w*\\s+)?(\\w+\\s+)?(dard|dukh\\w*|pain|ache|hurts?)'),
      E('(lower )?abdominal pain', 'abdomen pain', 'stomach ?ache', 'belly pain', 'pain in (the )?(stomach|abdomen|belly)'),
      D('पेट\\s*(में)?(\\s+\\S+)?\\s*दर्द', 'पोट(ात)?(\\s+\\S+)?\\s*दुख', 'வயிற்று\\s*வலி', 'வயிறு\\s*வலி', 'வயிற்றுவலி'),
    ],
  },
  {
    id: 'water_leaking',
    patterns: [
      R(
        '(pani|water|fluid)\\s+(\\w+\\s+)?((aa|a)\\s*(raha|rahi|rha|gaya|gya|gai)|gir\\w*|nikal\\w*|beh\\w*|bah\\w*|leak\\w*|tut\\w*)',
      ),
      E('water (broke|break\\w*|leak\\w*)', 'leaking (water|fluid)', 'fluid leak\\w*'),
      D(
        '(पानी|पाणी)(\\s+\\S+)?\\s*(आ\\s*रहा|आ\\s*रही|गिर|निकल|बह|जा\\s*रहा|जात|पडत|गेल)',
        'பனிக்குடம்',
        'நீர்\\s*கசிவு',
        'தண்ணீர்\\s*வருது',
      ),
    ],
  },
  {
    id: 'jaundice',
    patterns: [
      R(
        'piliya',
        'pil(a|i|e)\\s+(pad|ho|dikh)\\w*',
        '(hath|hatheli|talv\\w*|talu\\w*|ankh\\w*|skin|twacha|chamdi|sharir|badan|pair)\\s+(\\w+\\s+){0,2}pil(a|i|e)',
      ),
      E('jaundice', 'yellow\\w*'),
      D(
        'पीलिया',
        'कावीळ',
        'पीला\\s*(पड|हो)',
        'पीली\\s*(पड|हो)',
        '(हथेली|तलव|आंख|त्वचा|शरीर|डोळ|तळ)\\S*(\\s+\\S+){0,2}\\s*(पीला|पीली|पीले|पिवळ)',
        'पिवळ',
        'மஞ்சள்',
      ),
    ],
  },
  {
    id: 'umbilical_or_eye_pus',
    patterns: [
      R('(nal|nabhi|navel|cord|ankh|eye\\w*)\\s+(\\w+\\s+){0,3}(pus|mavad|kichad|chipchip|lal|red\\w*)'),
      E('(umbilic\\w*|cord|navel|eyes?)\\s+(\\w+\\s+){0,3}(pus|discharge|red\\w*)', 'pus'),
      D('(नाभि|नाल|नाळ|आंख|डोळ)\\S*(\\s+\\S+){0,3}\\s*(मवाद|पस|पू|लाल|चिपचिप|कीचड)', '(தொப்புள்|கண்).{0,15}(சீழ்|சிவப்பு)'),
    ],
  },
  {
    id: 'cough',
    patterns: [R('khansi', 'khasi', 'khokla', 'irumal'), E('cough\\w*'), D('खांसी', 'खोकला', 'இருமல்')],
  },
  {
    id: 'diarrhoea',
    patterns: [
      R('dast', 'loose motion\\w*', 'julab'),
      E('diarr?h?o?ea', 'loose stools?'),
      D('दस्त', 'जुलाब', 'पातळ\\s*शौच', 'வயிற்றுப்போக்கு'),
    ],
  },
  {
    id: 'chest_pain',
    patterns: [
      R('(sina|sine|chhati)\\s+(m\\w*\\s+)?(dard|dukh\\w*|pain)'),
      E('chest pain'),
      D('(सीने|सीना|छाती|छातीत)\\s*(में)?\\s*(दर्द|दुख)', 'நெஞ்சு\\s*வலி', 'மார்பு\\s*வலி'),
    ],
  },
  {
    id: 'weakness',
    patterns: [
      R('kamjori', 'kamjor', 'thakan', 'thakavat', 'ashakt\\w*'),
      E('weak\\w*', 'tired\\w*', 'fatigue'),
      D('कमजोरी', 'कमजोर', 'थकान', 'अशक्त', 'பலவீன', 'சோர்வு'),
    ],
  },
];

export const CATEGORY_PATTERNS: Record<Exclude<Category, 'other'>, RegExp[]> = {
  pregnant: [
    R('pregn\\w*', 'garbh\\w*', 'pet se', 'karppini', 'karbini', 'garodar', 'garbhar'),
    E('expecting', 'pregnant'),
    D('गर्भ', 'पेट\\s*से', 'गरोदर', 'गर्भार', 'கர்ப்ப'),
  ],
  newborn: [R('navjat', 'nav jat'), E('new ?born', 'neonate'), D('नवजात', 'பிறந்த\\s*குழந்தை', 'புதிதாக\\s*பிறந்த')],
  child: [
    R('bachcha', 'bachche', 'bachchi', 'bachchon', 'baccha', 'baby', 'beta', 'beti', 'shishu', 'mulga', 'mulgi', 'kulandai', 'kuzhandhai', 'kuzhanthai'),
    E('child', 'kid', 'son', 'daughter', 'toddler', 'boy', 'girl', 'infant'),
    D('बच्च', 'शिशु', 'बेटा', 'बेटी', 'मुलगा', 'मुलगी', 'बाळ', 'बालक', 'बालिका', 'குழந்தை', 'பாப்பா'),
  ],
  elder: [
    R('dadi', 'dada', 'nani', 'nana', 'buzurg', 'budha', 'budhi', 'ammaji', 'aaji', 'ajji', 'ajoba', 'paati', 'thatha'),
    E('elderly', 'elder', 'old (man|woman|lady)', 'grand(mother|father|ma|pa)', 'senior citizen'),
    D('दादी', 'दादा', 'नानी', 'नाना', 'बुजुर्ग', 'बूढ', 'वृद्ध', 'आजी', 'आजोबा', 'பாட்டி', 'தாத்தா', 'முதியவர்'),
  ],
};

// ---- Units (applied to normalised text; numbers are already digits) ----
export const MONTH =
  '(?:mahina|mahine|mahino|maheena|maheene|mahena|mhina|months?|महीना|महीने|महिना|महिने|महीनों|मास|மாதம்|மாசம்|மாத|matham|masam)';
export const YEAR = '(?:saal|sal|baras|varsh|varsha|years?|yrs?|साल|वर्ष\\S*|बरस|வயது|vayasu|vayathu)';
export const DAY = '(?:din|dino|dinon|days?|दिन|दिनों|दिवस\\S*|நாள்\\S*|naal)';
export const WEEK = '(?:hafte|hafta|hafton|weeks?|हफ्ते|हफ्ता|हफ्तों|आठवड\\S*|வாரம்\\S*)';
export const POSS = '(?:ka|ki|ke|का|की|के|चा|ची|चे|old)';
export const SINCE = '(?:se|से|pasun|पासून|from|since|ஆக|aaga)';

export const NEGATION = /^(?:\s+(?!and\b|aur\b|or\b|ya\b|but\b|par\b|lekin\b)\S+)?\s+(?:nahi|nahin|nhi|nai|नहीं|नही|नाही|இல்லை|illa|illai)(?![a-z])/;
export const NEGATION_BEFORE = /(?:^|\s)(?:no|not|koi|bina|without|कोई|बिना)\s+$/;

export const YES_WORDS = new Set([
  'haan', 'han', 'ha', 'haa', 'haanji', 'ji', 'jee', 'sahi', 'theek', 'thik', 'thick', 'correct', 'yes', 'yeah', 'yep', 'ok', 'okay', 'right', 'bilkul', 'ho', 'barobar',
  'हां', 'हाँ', 'हा', 'जी', 'सही', 'ठीक', 'बिल्कुल', 'हो', 'बरोबर', 'होय',
  'ஆமா', 'ஆம்', 'சரி', 'aama', 'aam', 'sari',
]);
export const NO_WORDS = new Set([
  'nahi', 'nahin', 'nai', 'na', 'naa', 'galat', 'no', 'nope', 'wrong', 'incorrect', 'nako', 'chuk',
  'नहीं', 'नही', 'ना', 'गलत', 'नाही', 'चूक', 'नको',
  'இல்லை', 'இல்ல', 'தப்பு', 'illa', 'illai', 'thappu',
]);

/** Words that can never be a person's name (normalised forms). */
export const NAME_STOP = new Set([
  // Hindi (roman)
  'aaj', 'aj', 'kal', 'abhi', 'unko', 'usko', 'isko', 'inko', 'mujhe', 'maine', 'mai', 'main', 'mein', 'me', 'hum', 'humne', 'mera', 'meri', 'uska', 'uski', 'unka', 'unki', 'unke', 'iska', 'iski',
  'ghar', 'mahila', 'aurat', 'didi', 'bhabhi', 'patient', 'mareez', 'marij', 'din', 'mahina', 'mahine', 'saal', 'sal', 'dard', 'pair', 'sar', 'sir', 'pet', 'saans', 'doodh', 'dudh',
  'hai', 'hain', 'tha', 'thi', 'the', 'ko', 'ki', 'ka', 'ke', 'se', 'aur', 'ya', 'bhi', 'to', 'toh', 'jo', 'wo', 'woh', 'vo', 'ye', 'yeh', 'is', 'us', 'naam', 'name', 'umar', 'umr', 'age',
  'visit', 'kiya', 'gayi', 'gai', 'gaya', 'subah', 'shaam', 'raat', 'phir', 'dobara', 'kya', 'kaun', 'kab', 'kaise', 'bahut', 'thoda', 'halka', 'tez', 'tej',
  // English
  'a', 'an', 'she', 'he', 'her', 'his', 'today', 'yesterday', 'visited', 'patient', 'baby', 'child', 'woman', 'lady', 'mother', 'man', 'old', 'months', 'month', 'pregnant', 'has', 'with', 'and', 'of', 'in', 'i', 'we', 'my', 'neighbor', 'neighbour', 'friend', 'sister', 'brother', 'having', 'feels', 'feeling', 'from', 'since', 'for', 'the', 'this', 'that', 'is', 'are', 'was', 'were', 'not', 'no', 'yes', 'please', 'actually', 'change', 'her', 'his',
  // Devanagari
  'आज', 'कल', 'अभी', 'उसको', 'उनको', 'इसको', 'मुझे', 'मैंने', 'मैं', 'में', 'हम', 'मेरा', 'मेरी', 'उसका', 'उसकी', 'उनका', 'उनकी', 'उनके', 'घर', 'महिला', 'औरत', 'दीदी', 'भाभी', 'मरीज',
  'दिन', 'महीना', 'महीने', 'साल', 'दर्द', 'पैर', 'सिर', 'सर', 'पेट', 'सांस', 'दूध', 'है', 'हैं', 'था', 'थी', 'थे', 'को', 'की', 'का', 'के', 'से', 'और', 'या', 'भी', 'तो', 'वो', 'वह', 'यह', 'ये', 'नाम', 'उम्र',
  'आहे', 'आज', 'काल', 'त्यांना', 'तिला', 'त्याला', 'नाव', 'नांव', 'वय',
  // Tamil
  'இன்று', 'நேற்று', 'அவருக்கு', 'அவளுக்கு', 'பெயர்', 'வயது',
]);

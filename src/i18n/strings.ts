import type { Category, Lang, SymptomId } from '../nlu/types';

export interface LangMeta {
  code: Lang;
  label: string;
  /** BCP-47 tag for speech recognition and synthesis */
  bcp47: string;
  experimental: boolean;
}

export const LANGS: LangMeta[] = [
  { code: 'hi', label: 'हिन्दी', bcp47: 'hi-IN', experimental: false },
  { code: 'en', label: 'English', bcp47: 'en-IN', experimental: false },
  { code: 'mr', label: 'मराठी', bcp47: 'mr-IN', experimental: true },
  { code: 'ta', label: 'தமிழ்', bcp47: 'ta-IN', experimental: true },
];

export interface Strings {
  tagline: string;
  tapToSpeak: string;
  cloudSpeechNotice: string;
  newVisit: string;
  listening: string;
  thinking: string;
  speaking: string;
  done: string;
  cancel: string;
  yes: string;
  no: string;
  save: string;
  home: string;
  todayVisits: string;
  noVisits: string;
  sample: string;
  demo: string;
  live: string;
  demoBanner: string;
  experimental: string;
  notice: string;
  sourcesLink: string;
  settings: string;
  language: string;
  demoMode: string;
  scenario: string;
  clearData: string;
  close: string;
  unsupported: string;
  micDenied: string;
  speechNetworkError: string;
  switchToDemo: string;
  // spoken prompts
  promptVisit: string;
  noiseRetry: string;
  noVisitDetails: string;
  fallbackIntro: string;
  askCategory: string;
  visitLanguage: string;
  detectedLanguage: string;
  chooseVisitLanguage: string;
  askName: string;
  confirmName: (name: string) => string;
  sahiHai: string;
  askCorrection: string;
  fGender: string;
  fPregnancyMonth: string;
  editValue: (field: string) => string;
  editSymptoms: string;
  noSymptoms: string;
  reviewVisit: string;
  didntUnderstand: string;
  sayYesNo: string;
  confirmSymptom: (symptom: string) => string;
  referral: (reasons: string) => string;
  notConfirmed: string;
  saveFailed: string;
  storageError: string;
  manualReply: string;
  typeReply: string;
  send: string;
  savedNoMatch: string;
  savedNoChecklist: string;
  // record card
  fName: string;
  fCategory: string;
  fSymptoms: string;
  fDuration: string;
  fAge: string;
  fFollowUp: string;
  nameUnknown: string;
  nameLater: string;
  referTitle: string;
  referFollowUp: string;
  noChecklistNote: string;
  matchedSign: string;
  pregMonth: (n: number) => string;
  years: (n: number) => string;
  months: (n: number) => string;
  days: (n: number) => string;
  sinceDays: (n: number) => string;
  tapCategory: string;
  tapSymptoms: string;
  speakName: string;
  categories: Record<Category, string>;
  symptoms: Record<SymptomId, string>;
  // workspace / shell
  workspaceLabel: string;
  visitHistory: string;
  recentVisits: string;
  allVisits: string;
  allFilter: string;
  flaggedFilter: string;
  brandCaption: string;
  savedOnDevice: string;
  careTitle: string;
  careSub: string;
  heroTitleHome: string;
  heroTitleVisits: string;
  heroTitleFlow: string;
  heroSubHome: string;
  heroSubFlow: string;
  heroEyebrow: string;
  heroHeading1: string;
  heroHeading2: string;
  heroBody: string;
  step1: string;
  step2: string;
  step3: string;
  voiceRecording: string;
  demoSession: string;
  footerNote: string;
  referredLabel: string;
}

const hi: Strings = {
  tagline: 'बोलकर विज़िट दर्ज करें',
  tapToSpeak: 'बोलने के लिए दबाएं',
  cloudSpeechNotice: 'लाइव आवाज़ को लिखने के लिए Sarvam को भेजा जाता है। आपका ब्राउज़र कैप्शन बना सकता है और Sarvam नोट पढ़कर सुना सकता है।',
  newVisit: 'नई विज़िट',
  listening: 'सुन रहे हैं…',
  thinking: 'समझ रहे हैं…',
  speaking: 'बोल रहे हैं…',
  done: 'हो गया',
  cancel: 'रद्द करें',
  yes: 'हाँ',
  no: 'नहीं',
  save: 'सेव करें',
  home: 'होम',
  todayVisits: 'आज की विज़िट',
  noVisits: 'अभी कोई विज़िट नहीं',
  sample: 'नमूना',
  demo: 'डेमो',
  live: 'लाइव',
  demoBanner: 'डेमो मोड: पहले से लिखी आवाज़, असली माइक नहीं',
  experimental: 'प्रायोगिक',
  notice: 'यह ऐप बीमारी की पहचान (डायग्नोसिस) नहीं करता और दवा नहीं बताता। यह सिर्फ़ आपकी बात को व्यवस्थित करता है और सरकारी चेकलिस्ट के खतरे के लक्षण दिखाता है। फ़ैसला ASHA, ANM और डॉक्टर का है।',
  sourcesLink: 'खतरे के लक्षण: स्रोत',
  settings: 'सेटिंग्स',
  language: 'भाषा',
  demoMode: 'डेमो मोड',
  scenario: 'डेमो सीन',
  clearData: 'सारा डेटा मिटाएं',
  close: 'बंद करें',
  unsupported: 'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। Chrome इस्तेमाल करें या डेमो मोड चालू करें।',
  micDenied: 'माइक की अनुमति नहीं मिली। ब्राउज़र सेटिंग में माइक चालू करें।',
  speechNetworkError: 'वॉइस सेवा उपलब्ध नहीं है (Brave या ऑफ़लाइन में आम है)। नीचे से चुनें या डेमो मोड चालू करें।',
  switchToDemo: 'डेमो मोड चालू करें',
  promptVisit: 'विज़िट के बारे में बोलिए।',
  noiseRetry: 'आवाज़ साफ़ नहीं आई, दोबारा बोलिए।',
  noVisitDetails: 'आपकी बात सुनाई दी, लेकिन विज़िट का विवरण समझ नहीं आया। कृपया मरीज़ का नाम, उम्र या लक्षण बताएं।',
  fallbackIntro: 'कोई बात नहीं। नीचे से चुनिए।',
  askCategory: 'यह कौन हैं — गर्भवती महिला, नवजात, बच्चा या बुज़ुर्ग?',
  visitLanguage: 'विज़िट की भाषा',
  detectedLanguage: 'पहचानी गई भाषा',
  chooseVisitLanguage: 'इस विज़िट के लिए जवाब किस भाषा में चाहिए?',
  askName: 'उनका नाम क्या है?',
  confirmName: (n) => `नाम ${n} है। सही है?`,
  sahiHai: 'सही है?',
  askCorrection: 'क्या बदलना है? लिंग या लक्षण जैसा फ़ील्ड बोलें, या सही जानकारी बताएं।',
  fGender: 'लिंग',
  fPregnancyMonth: 'गर्भावस्था का महीना',
  editValue: field => `${field} के लिए क्या दर्ज करूँ? नया जवाब बोलें या लिखें।`,
  editSymptoms: 'सभी सही लक्षण बोलें या नीचे चुनें। कोई नहीं है तो “कोई लक्षण नहीं” कहें।',
  noSymptoms: 'कोई लक्षण नहीं',
  reviewVisit: 'विज़िट की समीक्षा करें',
  didntUnderstand: 'समझ नहीं आया।',
  sayYesNo: 'हाँ या नहीं बोलिए।',
  confirmSymptom: (s) => `क्या ${s} है? हाँ या नहीं बोलिए।`,
  referral: (r) => `यह केस स्वास्थ्य केंद्र भेजना चाहिए। कारण: ${r}।`,
  notConfirmed: 'विज़िट सेव नहीं हुई क्योंकि विवरण की पुष्टि नहीं हो सकी। जारी रखने के लिए इसी विज़िट की समीक्षा करें।',
  saveFailed: 'विज़िट सेव नहीं हुई। इस पेज पर रहें, ब्राउज़र में जगह या स्टोरेज की अनुमति जाँचें और फिर सेव करें।',
  storageError: 'इस ब्राउज़र में बदलाव सेव नहीं हुआ। स्टोरेज की जगह और अनुमति जाँचें।',
  manualReply: 'इसी विज़िट को जारी रखने के लिए जवाब लिखें या चुनें।',
  typeReply: 'अपना जवाब लिखें',
  send: 'भेजें',
  savedNoMatch: 'विज़िट सेव हो गई। चेकलिस्ट का कोई खतरे का लक्षण मेल नहीं खाया। शक हो तो ANM से बात करें।',
  savedNoChecklist: 'विज़िट सेव हो गई। इस श्रेणी के लिए ऐप में कोई सरकारी चेकलिस्ट नहीं है।',
  fName: 'नाम',
  fCategory: 'श्रेणी',
  fSymptoms: 'लक्षण',
  fDuration: 'कब से',
  fAge: 'उम्र',
  fFollowUp: 'आगे',
  nameUnknown: 'नाम नहीं मिला',
  nameLater: 'नाम बाद में',
  referTitle: 'स्वास्थ्य केंद्र रेफ़र करें',
  referFollowUp: 'आज ही स्वास्थ्य केंद्र रेफ़र करें',
  noChecklistNote: 'इस श्रेणी के लिए कोई चेकलिस्ट नहीं — सिर्फ़ रिकॉर्ड।',
  matchedSign: 'चेकलिस्ट में दर्ज लक्षण',
  pregMonth: (n) => `${n} महीना`,
  years: (n) => `${n} साल`,
  months: (n) => `${n} महीने`,
  days: (n) => `${n} दिन`,
  sinceDays: (n) => `${n} दिन से`,
  tapCategory: 'यह कौन हैं?',
  tapSymptoms: 'क्या लक्षण हैं?',
  speakName: 'नाम बोलें',
  categories: { pregnant: 'गर्भवती महिला', newborn: 'नवजात', child: 'बच्चा', elder: 'बुज़ुर्ग', other: 'अन्य' },
  symptoms: {
    swelling: 'सूजन',
    headache: 'सिर दर्द',
    blurred_vision: 'धुंधला दिखना',
    dizziness: 'चक्कर',
    bleeding: 'खून आना',
    convulsions: 'दौरे / झटके',
    fever: 'बुखार',
    high_fever: 'तेज़ बुखार',
    body_cold: 'शरीर ठंडा',
    breathing_difficulty: 'सांस में तकलीफ़',
    not_feeding: 'दूध / पानी नहीं पी रहा',
    vomiting: 'उल्टी',
    vomiting_severe: 'बार-बार उल्टी',
    lethargic: 'सुस्ती / बेहोशी',
    reduced_movement: 'हलचल कम',
    abdominal_pain: 'पेट दर्द',
    water_leaking: 'पानी जाना',
    jaundice: 'पीलिया',
    umbilical_or_eye_pus: 'नाभि / आँख से मवाद',
    cough: 'खांसी',
    diarrhoea: 'दस्त',
    chest_pain: 'सीने में दर्द',
    weakness: 'कमज़ोरी',
  },
  workspaceLabel: 'आपका कार्यक्षेत्र',
  visitHistory: 'विज़िट इतिहास',
  recentVisits: 'हाल की विज़िट',
  allVisits: 'सभी विज़िट',
  allFilter: 'सभी',
  flaggedFilter: 'चिह्नित',
  brandCaption: 'कागज़ी काम से आज़ादी।',
  savedOnDevice: 'इस फ़ोन में सुरक्षित',
  careTitle: 'देखभाल के लिए ज़्यादा समय।',
  careSub: 'नोट्स की ज़िम्मेदारी अपनी आवाज़ को दें।',
  heroTitleHome: 'आपकी आवाज़, थोड़ी और देखभाल।',
  heroTitleVisits: 'हर विज़िट, याद रखी गई।',
  heroTitleFlow: 'एक विज़िट। एक बातचीत।',
  heroSubHome: 'लिखने में कम समय। ज़रूरतमंद लोगों के साथ ज़्यादा समय।',
  heroSubFlow: 'स्वाभाविक रूप से बोलें। सेव करने से पहले हर जानकारी जांच लें।',
  heroEyebrow: 'रोज़मर्रा के काम के लिए',
  heroHeading1: 'विज़िट बोलकर दर्ज करें।',
  heroHeading2: 'रिश्ता बनाए रखें।',
  heroBody: 'नाम, लक्षण, छोटी-छोटी बातें — बस बोलें, हम व्यवस्थित कर देंगे।',
  step1: 'स्वाभाविक बोलें',
  step2: 'मिलकर जांचें',
  step3: 'विज़िट सेव करें',
  voiceRecording: 'वॉइस रिकॉर्डिंग',
  demoSession: 'डेमो सत्र',
  footerNote: 'फ्रंटलाइन स्वास्थ्य कर्मियों के लिए।',
  referredLabel: 'रेफ़र किया गया',
};

const en: Strings = {
  tagline: 'Record home visits by speaking',
  tapToSpeak: 'Tap to speak',
  cloudSpeechNotice: 'Live audio goes to Sarvam for transcription. Your browser may process captions, and Sarvam may read the note aloud.',
  newVisit: 'New visit',
  listening: 'Listening…',
  thinking: 'Understanding…',
  speaking: 'Speaking…',
  done: 'Done',
  cancel: 'Cancel',
  yes: 'Yes',
  no: 'No',
  save: 'Save',
  home: 'Home',
  todayVisits: "Today's visits",
  noVisits: 'No visits yet',
  sample: 'Sample',
  demo: 'DEMO',
  live: 'LIVE',
  demoBanner: 'DEMO MODE: pre-scripted speech, not the live microphone',
  experimental: 'Experimental',
  notice: 'This app does not diagnose and never recommends medicines. It organises what you said and highlights danger signs listed in government checklists. The ASHA, ANM and doctor decide.',
  sourcesLink: 'Danger-sign sources',
  settings: 'Settings',
  language: 'Language',
  demoMode: 'Demo Mode',
  scenario: 'Demo scenario',
  clearData: 'Clear all data',
  close: 'Close',
  unsupported: 'Speech recognition is not available in this browser. Use Chrome, or turn on Demo Mode.',
  micDenied: 'Microphone permission was denied. Enable the microphone in browser settings.',
  speechNetworkError: 'Browser speech service is unreachable (common in Brave or offline). Choose below or switch to Demo Mode.',
  switchToDemo: 'Switch to Demo Mode',
  promptVisit: 'Tell me about the visit.',
  noiseRetry: "I couldn't hear clearly. Please say it again.",
  noVisitDetails: 'I heard you, but couldn’t identify visit details. Please describe the patient’s name, age or symptoms.',
  fallbackIntro: 'No problem. Please choose below.',
  askCategory: 'Who is this — a pregnant woman, newborn, child or elder?',
  visitLanguage: 'Visit language',
  detectedLanguage: 'Detected visit language',
  chooseVisitLanguage: 'Which language should I use for this visit?',
  askName: 'What is their name?',
  confirmName: (n) => `The name is ${n}. Is that right?`,
  sahiHai: 'Is that right?',
  askCorrection: 'What should I change? Say a field, like gender or symptoms, or tell me the correction.',
  fGender: 'Gender',
  fPregnancyMonth: 'Pregnancy month',
  editValue: field => `What should I record for ${field}? Say or type the new value.`,
  editSymptoms: 'Say the complete corrected list or select the symptoms below. If there are none, say “no symptoms”.',
  noSymptoms: 'No symptoms reported',
  reviewVisit: 'Review visit',
  didntUnderstand: "I didn't understand.",
  sayYesNo: 'Please say yes or no.',
  confirmSymptom: (s) => `Is there ${s}? Please say yes or no.`,
  referral: (r) => `This case should be referred to the health centre. Reason: ${r}.`,
  notConfirmed: 'Visit not saved because the details were not confirmed. Review this visit to continue.',
  saveFailed: 'Visit not saved. Keep this page open, check browser storage space or permissions, then try Save again.',
  storageError: 'Changes could not be saved on this device. Check browser storage space and permissions.',
  manualReply: 'Type or tap your answer to continue this visit.',
  typeReply: 'Type your answer',
  send: 'Send',
  savedNoMatch: 'Visit saved. No checklist danger sign matched. If in doubt, talk to the ANM.',
  savedNoChecklist: 'Visit saved. The app has no government checklist for this category.',
  fName: 'Name',
  fCategory: 'Category',
  fSymptoms: 'Symptoms',
  fDuration: 'Duration',
  fAge: 'Age',
  fFollowUp: 'Next',
  nameUnknown: 'Name not found',
  nameLater: 'Name later',
  referTitle: 'Refer to health centre',
  referFollowUp: 'Refer to health centre today',
  noChecklistNote: 'No checklist for this category — record only.',
  matchedSign: 'Listed danger sign',
  pregMonth: (n) => `month ${n}`,
  years: (n) => `${n} years`,
  months: (n) => `${n} months`,
  days: (n) => `${n} days`,
  sinceDays: (n) => `for ${n} days`,
  tapCategory: 'Who is this?',
  tapSymptoms: 'Which symptoms?',
  speakName: 'Say name',
  categories: { pregnant: 'Pregnant woman', newborn: 'Newborn', child: 'Child', elder: 'Elder', other: 'Other' },
  symptoms: {
    swelling: 'swelling',
    headache: 'headache',
    blurred_vision: 'blurred vision',
    dizziness: 'dizziness',
    bleeding: 'bleeding',
    convulsions: 'fits / convulsions',
    fever: 'fever',
    high_fever: 'high fever',
    body_cold: 'body cold to touch',
    breathing_difficulty: 'difficulty breathing',
    not_feeding: 'not feeding / drinking',
    vomiting: 'vomiting',
    vomiting_severe: 'vomiting everything',
    lethargic: 'lethargic / unconscious',
    reduced_movement: 'reduced movement',
    abdominal_pain: 'abdominal pain',
    water_leaking: 'leaking water',
    jaundice: 'jaundice (yellow)',
    umbilical_or_eye_pus: 'pus from cord / eyes',
    cough: 'cough',
    diarrhoea: 'diarrhoea',
    chest_pain: 'chest pain',
    weakness: 'weakness',
  },
  workspaceLabel: 'Your workspace',
  visitHistory: 'Visit history',
  recentVisits: 'Recent visits',
  allVisits: 'All visits',
  allFilter: 'All',
  flaggedFilter: 'Flagged',
  brandCaption: 'A little less paperwork.',
  savedOnDevice: 'Visits saved on this device',
  careTitle: 'More time for care.',
  careSub: 'Let your voice take care of the notes.',
  heroTitleHome: 'Your voice. A little more care.',
  heroTitleVisits: 'Every visit, remembered.',
  heroTitleFlow: 'One visit. One conversation.',
  heroSubHome: 'Less time writing. More time with the people who need you.',
  heroSubFlow: 'Speak naturally. Review every detail before saving.',
  heroEyebrow: 'Made for your everyday',
  heroHeading1: 'Speak the visit.',
  heroHeading2: 'Keep the connection.',
  heroBody: "Names, symptoms, little details. Just say it — we'll help you record it.",
  step1: 'Speak naturally',
  step2: 'Review together',
  step3: 'Save your visit',
  voiceRecording: 'Voice recording',
  demoSession: 'Demo session',
  footerNote: 'Thoughtfully made for frontline care.',
  referredLabel: 'Referred',
};

const mr: Strings = {
  ...hi,
  tagline: 'बोलून भेट नोंदवा',
  tapToSpeak: 'बोलण्यासाठी दाबा',
  cloudSpeechNotice: 'बोललेले शब्द लिहिण्यासाठी आवाज Sarvam कडे पाठवला जातो. ब्राउझर कॅप्शन तयार करू शकतो आणि Sarvam नोंद वाचून दाखवू शकते.',
  newVisit: 'नवीन भेट',
  listening: 'ऐकत आहे…',
  thinking: 'समजून घेत आहे…',
  speaking: 'बोलत आहे…',
  done: 'झाले',
  cancel: 'रद्द करा',
  yes: 'हो',
  no: 'नाही',
  save: 'सेव्ह करा',
  home: 'मुख्यपृष्ठ',
  sourcesLink: 'धोक्याची लक्षणे: स्रोत',
  settings: 'सेटिंग्ज',
  todayVisits: 'आजच्या भेटी',
  noVisits: 'अजून भेट नाही',
  demoBanner: 'डेमो मोड: आधी लिहिलेला आवाज, खरा माइक नाही',
  experimental: 'प्रायोगिक',
  notice: 'हे ॲप निदान करत नाही आणि औषध सांगत नाही. ते फक्त तुमचे बोलणे व्यवस्थित करते आणि सरकारी यादीतील धोक्याची लक्षणे दाखवते.',
  promptVisit: 'भेटीबद्दल सांगा.',
  noiseRetry: 'आवाज स्पष्ट आला नाही, पुन्हा बोला.',
  noVisitDetails: 'तुमचे बोलणे ऐकू आले, पण भेटीचा तपशील समजला नाही. कृपया रुग्णाचे नाव, वय किंवा लक्षणे सांगा.',
  fallbackIntro: 'काही हरकत नाही. खालून निवडा.',
  askCategory: 'हे कोण आहेत — गरोदर महिला, नवजात बाळ, मूल की वृद्ध?',
  visitLanguage: 'भेटीची भाषा',
  detectedLanguage: 'ओळखलेली भाषा',
  chooseVisitLanguage: 'या भेटीसाठी मी कोणत्या भाषेत बोलू?',
  askName: 'त्यांचे नाव काय आहे?',
  confirmName: (n) => `नाव ${n} आहे. बरोबर आहे का?`,
  sahiHai: 'बरोबर आहे का?',
  fSymptoms: 'लक्षणे',
  tapSymptoms: 'कोणती लक्षणे आहेत?',
  askCorrection: 'काय बदलायचे आहे? लिंग किंवा लक्षणे असे बोला, किंवा योग्य माहिती सांगा.',
  fGender: 'लिंग',
  fPregnancyMonth: 'गर्भाचा महिना',
  fName: 'नाव', fAge: 'वय', fCategory: 'प्रकार', fDuration: 'कालावधी',
  editValue: field => `${field} यासाठी काय नोंदवू? नवीन उत्तर बोला किंवा लिहा.`,
  editSymptoms: 'सर्व योग्य लक्षणे सांगा किंवा खाली निवडा. एकही नसेल तर “लक्षणे नाहीत” म्हणा.',
  noSymptoms: 'लक्षणे नाहीत',
  reviewVisit: 'भेटीचा तपशील तपासा',
  didntUnderstand: 'समजले नाही.',
  sayYesNo: 'हो किंवा नाही म्हणा.',
  confirmSymptom: (s) => `${s} आहे का? हो किंवा नाही म्हणा.`,
  referral: (r) => `हे प्रकरण आरोग्य केंद्रात पाठवावे. कारण: ${r}.`,
  notConfirmed: 'तपशीलांची पुष्टी झाली नाही, त्यामुळे भेट सेव्ह झाली नाही. पुढे जाण्यासाठी याच भेटीचा तपशील तपासा.',
  saveFailed: 'भेट सेव्ह झाली नाही. हे पान उघडे ठेवा, ब्राउझरमधील जागा किंवा परवानगी तपासा आणि पुन्हा सेव्ह करा.',
  storageError: 'बदल सेव्ह झाले नाहीत. ब्राउझरमधील जागा आणि परवानगी तपासा.',
  manualReply: 'ही भेट सुरू ठेवण्यासाठी उत्तर लिहा किंवा निवडा.',
  typeReply: 'उत्तर लिहा',
  send: 'पाठवा',
  savedNoMatch: 'भेट सेव्ह झाली. यादीतील कोणतेही धोक्याचे लक्षण जुळले नाही. शंका असल्यास ANM शी बोला.',
  savedNoChecklist: 'भेट सेव्ह झाली. या गटासाठी ॲपमध्ये सरकारी यादी नाही.',
  referTitle: 'आरोग्य केंद्रात पाठवा',
  referFollowUp: 'आजच आरोग्य केंद्रात पाठवा',
  pregMonth: (n) => `${n} वा महिना`,
  years: (n) => `${n} वर्षे`,
  months: (n) => `${n} महिने`,
  days: (n) => `${n} दिवस`,
  sinceDays: (n) => `${n} दिवसांपासून`,
  categories: { pregnant: 'गरोदर महिला', newborn: 'नवजात बाळ', child: 'मूल', elder: 'वृद्ध', other: 'इतर' },
  symptoms: {
    ...hi.symptoms,
    swelling: 'सूज',
    headache: 'डोकेदुखी',
    bleeding: 'रक्तस्राव',
    fever: 'ताप',
    high_fever: 'जास्त ताप',
    breathing_difficulty: 'श्वास घेण्यास त्रास',
    not_feeding: 'दूध पीत नाही',
    vomiting: 'उलटी',
    reduced_movement: 'हालचाल कमी',
    abdominal_pain: 'पोटदुखी',
    jaundice: 'कावीळ',
    cough: 'खोकला',
    weakness: 'अशक्तपणा',
  },
  workspaceLabel: 'तुमचे कार्यक्षेत्र',
  visitHistory: 'भेटींचा इतिहास',
  recentVisits: 'अलीकडील भेटी',
  allVisits: 'सर्व भेटी',
  allFilter: 'सर्व',
  flaggedFilter: 'चिन्हांकित',
  brandCaption: 'कागदपत्रे कमी, काळजी जास्त.',
  savedOnDevice: 'या फोनवर सुरक्षित',
  careTitle: 'काळजीसाठी अधिक वेळ.',
  careSub: 'नोंदींची जबाबदारी तुमच्या आवाजावर सोपवा.',
  heroTitleHome: 'तुमचा आवाज, थोडी अधिक काळजी.',
  heroTitleVisits: 'प्रत्येक भेट लक्षात.',
  heroTitleFlow: 'एक भेट. एक संवाद.',
  heroSubHome: 'लिहिण्यात कमी वेळ. गरजू लोकांसोबत अधिक वेळ.',
  heroSubFlow: 'नैसर्गिकपणे बोला. सेव्ह करण्यापूर्वी प्रत्येक तपशील तपासा.',
  heroEyebrow: 'रोजच्या कामासाठी',
  heroHeading1: 'भेट बोलून नोंदवा.',
  heroHeading2: 'नाते जपा.',
  heroBody: 'नावे, लक्षणे, छोटे तपशील — फक्त बोला, आम्ही नोंद ठेवू.',
  step1: 'नैसर्गिक बोला',
  step2: 'एकत्र तपासा',
  step3: 'भेट सेव्ह करा',
  voiceRecording: 'व्हॉइस रेकॉर्डिंग',
  demoSession: 'डेमो सत्र',
  footerNote: 'फ्रंटलाइन आरोग्य कर्मचाऱ्यांसाठी.',
  referredLabel: 'रेफर केले',
};

const ta: Strings = {
  ...en,
  tagline: 'பேசி வருகையைப் பதிவு செய்யுங்கள்',
  tapToSpeak: 'பேச அழுத்தவும்',
  cloudSpeechNotice: 'பேச்சை எழுத்தாக மாற்ற ஒலி Sarvam சேவைக்கு அனுப்பப்படும். உங்கள் உலாவியும் உரையைக் காட்டலாம். Sarvam குறிப்பை வாசிக்கலாம்.',
  newVisit: 'புதிய வருகை',
  listening: 'கேட்கிறது…',
  thinking: 'புரிந்துகொள்கிறது…',
  speaking: 'பேசுகிறது…',
  done: 'முடிந்தது',
  cancel: 'ரத்து',
  yes: 'ஆம்',
  no: 'இல்லை',
  save: 'சேமி',
  home: 'முகப்பு',
  sourcesLink: 'அபாய அறிகுறி ஆதாரங்கள்',
  settings: 'அமைப்புகள்',
  todayVisits: 'இன்றைய வருகைகள்',
  noVisits: 'இன்னும் வருகை இல்லை',
  demoBanner: 'டெமோ முறை: முன்பே எழுதிய பேச்சு, நேரடி மைக் அல்ல',
  experimental: 'சோதனை',
  notice: 'இந்த செயலி நோயறிதல் செய்யாது, மருந்து பரிந்துரைக்காது. நீங்கள் சொன்னதை ஒழுங்குபடுத்தி, அரசு பட்டியலில் உள்ள அபாய அறிகுறிகளைக் காட்டும்.',
  promptVisit: 'வருகையைப் பற்றி சொல்லுங்கள்.',
  noiseRetry: 'குரல் தெளிவாக இல்லை, மீண்டும் சொல்லுங்கள்.',
  noVisitDetails: 'நீங்கள் பேசியது கேட்டது, ஆனால் வருகை விவரங்களை அறிய முடியவில்லை. நோயாளியின் பெயர், வயது அல்லது அறிகுறிகளைக் கூறுங்கள்.',
  fallbackIntro: 'பரவாயில்லை. கீழே தேர்வு செய்யுங்கள்.',
  askCategory: 'இவர் யார் — கர்ப்பிணி, பிறந்த குழந்தை, குழந்தை அல்லது முதியவர்?',
  visitLanguage: 'வருகைக்கான மொழி',
  detectedLanguage: 'கண்டறியப்பட்ட மொழி',
  chooseVisitLanguage: 'இந்த வருகைக்கு எந்த மொழியில் பேச வேண்டும்?',
  askName: 'அவர் பெயர் என்ன?',
  confirmName: (n) => `பெயர் ${n}. சரியா?`,
  sahiHai: 'சரியா?',
  fSymptoms: 'அறிகுறிகள்',
  tapSymptoms: 'என்ன அறிகுறிகள் உள்ளன?',
  askCorrection: 'எதை மாற்ற வேண்டும்? பாலினம் அல்லது அறிகுறிகள் என்று சொல்லலாம், அல்லது சரியான விவரத்தைச் சொல்லுங்கள்.',
  fGender: 'பாலினம்',
  fPregnancyMonth: 'கர்ப்ப மாதம்',
  fName: 'பெயர்', fAge: 'வயது', fCategory: 'வகை', fDuration: 'கால அளவு',
  editValue: field => `${field} என்ன என்று பதிவு செய்ய வேண்டும்? புதிய பதிலைச் சொல்லுங்கள் அல்லது எழுதுங்கள்.`,
  editSymptoms: 'சரியான அறிகுறிகள் அனைத்தையும் சொல்லுங்கள் அல்லது கீழே தேர்ந்தெடுங்கள். எதுவும் இல்லை என்றால் “அறிகுறிகள் இல்லை” என்று சொல்லுங்கள்.',
  noSymptoms: 'அறிகுறிகள் இல்லை',
  reviewVisit: 'வருகை விவரங்களைச் சரிபார்க்கவும்',
  didntUnderstand: 'புரியவில்லை.',
  sayYesNo: 'ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.',
  confirmSymptom: (s) => `${s} இருக்கிறதா? ஆம் அல்லது இல்லை சொல்லுங்கள்.`,
  referral: (r) => `இவரை சுகாதார நிலையத்திற்கு அனுப்ப வேண்டும். காரணம்: ${r}.`,
  notConfirmed: 'விவரங்கள் உறுதிப்படுத்தப்படாததால் வருகை சேமிக்கப்படவில்லை. தொடர இந்த வருகை விவரங்களைச் சரிபார்க்கவும்.',
  saveFailed: 'வருகை சேமிக்கப்படவில்லை. இந்தப் பக்கத்தைத் திறந்தபடி வைத்து, உலாவியின் சேமிப்பிடத்தையும் அனுமதியையும் சரிபார்த்து மீண்டும் சேமிக்கவும்.',
  storageError: 'மாற்றங்களைச் சேமிக்க முடியவில்லை. உலாவியின் சேமிப்பிடத்தையும் அனுமதியையும் சரிபார்க்கவும்.',
  manualReply: 'இந்த வருகையைத் தொடர பதிலைத் தட்டச்சு செய்யவும் அல்லது தேர்ந்தெடுக்கவும்.',
  typeReply: 'பதிலைத் தட்டச்சு செய்யவும்',
  send: 'அனுப்பு',
  savedNoMatch: 'வருகை சேமிக்கப்பட்டது. பட்டியலில் உள்ள அபாய அறிகுறி எதுவும் பொருந்தவில்லை. சந்தேகம் இருந்தால் ANM-இடம் பேசுங்கள்.',
  savedNoChecklist: 'வருகை சேமிக்கப்பட்டது. இந்த வகைக்கு அரசு பட்டியல் இல்லை.',
  referTitle: 'சுகாதார நிலையத்திற்கு அனுப்பவும்',
  referFollowUp: 'இன்றே சுகாதார நிலையத்திற்கு அனுப்பவும்',
  pregMonth: (n) => `${n} வது மாதம்`,
  years: (n) => `${n} வயது`,
  months: (n) => `${n} மாதம்`,
  days: (n) => `${n} நாள்`,
  sinceDays: (n) => `${n} நாட்களாக`,
  categories: { pregnant: 'கர்ப்பிணி', newborn: 'பிறந்த குழந்தை', child: 'குழந்தை', elder: 'முதியவர்', other: 'மற்றவர்' },
  symptoms: {
    ...en.symptoms,
    swelling: 'வீக்கம்',
    headache: 'தலைவலி',
    bleeding: 'இரத்தப்போக்கு',
    convulsions: 'வலிப்பு',
    fever: 'காய்ச்சல்',
    high_fever: 'அதிக காய்ச்சல்',
    breathing_difficulty: 'மூச்சுத் திணறல்',
    vomiting: 'வாந்தி',
    abdominal_pain: 'வயிற்று வலி',
    jaundice: 'மஞ்சள் காமாலை',
    cough: 'இருமல்',
    weakness: 'பலவீனம்',
  },
  workspaceLabel: 'உங்கள் பணியிடம்',
  visitHistory: 'வருகை வரலாறு',
  recentVisits: 'சமீபத்திய வருகைகள்',
  allVisits: 'அனைத்து வருகைகள்',
  allFilter: 'அனைத்தும்',
  flaggedFilter: 'குறிக்கப்பட்டவை',
  brandCaption: 'காகித வேலை குறைவு, கவனிப்பு அதிகம்.',
  savedOnDevice: 'இந்த சாதனத்தில் சேமிக்கப்பட்டது',
  careTitle: 'கவனிப்புக்கு அதிக நேரம்.',
  careSub: 'குறிப்புகளை உங்கள் குரலே கவனித்துக்கொள்ளட்டும்.',
  heroTitleHome: 'உங்கள் குரல். இன்னும் கொஞ்சம் அக்கறை.',
  heroTitleVisits: 'ஒவ்வொரு வருகையும் நினைவில்.',
  heroTitleFlow: 'ஒரு வருகை. ஒரு உரையாடல்.',
  heroSubHome: 'எழுத குறைந்த நேரம். தேவைப்படுவோருடன் அதிக நேரம்.',
  heroSubFlow: 'இயல்பாகப் பேசுங்கள். சேமிக்கும் முன் சரிபாருங்கள்.',
  heroEyebrow: 'உங்கள் அன்றாடப் பணிக்காக',
  heroHeading1: 'வருகையைப் பேசுங்கள்.',
  heroHeading2: 'தொடர்பைப் பேணுங்கள்.',
  heroBody: 'பெயர், அறிகுறிகள், விவரங்கள் — சொல்லுங்கள், நாங்கள் பதிவு செய்கிறோம்.',
  step1: 'இயல்பாகப் பேசுங்கள்',
  step2: 'சேர்ந்து சரிபாருங்கள்',
  step3: 'சேமிக்கவும்',
  voiceRecording: 'குரல் பதிவு',
  demoSession: 'டெமோ அமர்வு',
  footerNote: 'முன்கள சுகாதாரப் பணியாளர்களுக்காக.',
  referredLabel: 'பரிந்துரைக்கப்பட்டது',
};

export const STRINGS: Record<Lang, Strings> = { hi, en, mr, ta };

export function langMeta(code: Lang): LangMeta {
  return LANGS.find((l) => l.code === code) ?? LANGS[0];
}

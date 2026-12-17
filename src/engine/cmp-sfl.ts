import type {
  ClarifierAnswer,
  CoachMode,
  EmergencyCategory,
  FusionSource,
  SupportedLanguage,
  SymptomActionMode,
  SymptomAssistPrior,
  SymptomClarifierQuestion,
  SymptomFusionDecision,
  SymptomFusionInput,
} from '../types/emergency';

const CATEGORIES: readonly EmergencyCategory[] = [
  'airway',
  'cardiac',
  'neuro',
  'trauma',
];
const MAX_FREE_TEXT_LENGTH = 600;
const AI_MAX_WEIGHT_FACTOR = 0.85;

export const ALLOWLISTED_CLINICAL_FLAGS: ReadonlySet<string> = new Set([
  'POSSIBLE_ARREST',
  'UNRESPONSIVE_COLLAPSE',
  'SILENT_CHOKING',
  'MASSIVE_HEMORRHAGE',
  'BEFAST_CUE',
  'LVO_CUE',
  'HEMORRHAGIC_HEADACHE_CUE',
  'ACTIVE_SEIZURE_CUE',
  'HYPOGLYCEMIA_CUE',
  'CHEST_PAIN_CUE',
  'CARDIOGENIC_SHOCK_CUE',
  'ANAPHYLAXIS_CUE',
  'HYPOXIA_CYANOSIS_CUE',
  'DROWNING_SMOKE_CUE',
  'CSPINE_ACCIDENT_CUE',
  'HEAD_TRAUMA_CUE',
  'MAJOR_BURNS_CUE',
  'SNAKEBITE_CUE',
  'PENETRATING_TRAUMA_CUE',
  'PEDIATRIC_INFANT_CUE',
  'AMBIGUOUS_FALLBACK_ESCALATION',
]);

interface LexiconRule {
  id: string;
  category: EmergencyCategory;
  weight: number;
  flags: readonly string[];
  preFillSign?: string;
  directTrigger?: boolean;
  /** Absence-is-emergency patterns skip benign negation suppression */
  isAbsenceEmergency?: boolean;
  coachTrigger?: 'cpr' | 'choking' | 'bleeding';
  patterns: readonly RegExp[];
}

interface ClarifierDefinition {
  id: string;
  tier: 0 | 1;
  targetCategory: EmergencyCategory;
  discriminates: readonly EmergencyCategory[];
  mapsToSign: string;
  yesWeight: number;
  yesFlags: readonly string[];
  coachOnYes?: 'cpr' | 'choking' | 'bleeding';
  prompts: Record<SupportedLanguage, string>;
}

const INFANT_PATTERNS: readonly RegExp[] = [
  /\b(infant|newborn|baby|toddler|neonate|months?\s*old)\b/i,
  /\b(shishu|navjat|chhota\s*bachcha|bal|baal)\b/i,
  /(शिशु|नवजात|छोटा बच्चा|लहान बाळ|बाळ)/,
];

const BREATHING_NORMAL_PATTERNS: readonly RegExp[] = [
  /\b(breathing\s+(ok|okay|fine|normal|normally|well)|is\s+breathing\s+(ok|fine|normally))\b/i,
  /\b(saans\s+(theek|thik|normal|chal\s*rahi|aa\s*rahi)|shwas\s+(theek|normal|vyavasthit|chalu))\b/i,
  /(सांस\s*(ठीक|सामान्य|चल रही)|श्वास\s*(ठीक|सामान्य|व्यवस्थित|चालू))/,
];

const EN_PRE_NEGATION = /\b(no|not|without|never|denies|none)\b/i;
const INDIC_POST_NEGATION =
  /\b(nahi|theek|thik|normal|ok)\b|(नहीं|नाही|ठीक|सामान्य)/i;

const LEXICON_RULES: readonly LexiconRule[] = [
  // --- INSTANT LIFE-THREAT STAGE A (Absence-Is-Emergency & Severe Acute) ---
  {
    id: 'arrest_not_breathing',
    category: 'cardiac',
    weight: 0.98,
    flags: ['POSSIBLE_ARREST'],
    preFillSign: 'unresponsiveNotBreathing',
    directTrigger: true,
    isAbsenceEmergency: true,
    coachTrigger: 'cpr',
    patterns: [
      /\b(not\s+breathing|no\s+breathing|stopped\s+breathing|ceased\s+breathing|not\s+taking\s+breath|agonal|gasping\s+for\s+air|no\s+pulse|no\s+heartbeat|cardiac\s+arrest|heart\s+stopped)\b/i,
      /\b(saans\s+(nahi|ruk|band)|saans\s+nahi\s+(aa|le)|shwas\s+(band|ruk|nahi)|dhadkan\s+(band|ruk|nahi)|nabz\s+nahi)\b/i,
      /(सांस\s*(नहीं|रुक|बंद)|श्वास\s*(बंद|नाही|थांब)|धड़कन\s*(बंद|रुक)|नाड़ी\s*नहीं|हृदय\s*बंद)/,
    ],
  },
  {
    id: 'unresponsive_collapse',
    category: 'cardiac',
    weight: 0.85,
    flags: ['UNRESPONSIVE_COLLAPSE'],
    preFillSign: 'droppedResponsiveness',
    directTrigger: false,
    isAbsenceEmergency: true,
    patterns: [
      /\b(unconscious|unresponsive|not\s+responding|not\s+waking|passed\s+out|collapsed|fainted\s+and\s+not\s+waking)\b/i,
      /\b(behosh|beshudh|hosh\s+me\s+nahi|shuddhi\s*(nahi|var\s+nahi)|uth\s+nahi\s+raha|uthat\s+nahi)\b/i,
      /(बेहोश|बेशुद्ध|होश\s*में\s*नहीं|शुद्धीवर\s*नाही|उठ\s*नहीं\s*रहा|उठत\s*नाही)/,
    ],
  },
  {
    id: 'silent_choking',
    category: 'airway',
    weight: 0.96,
    flags: ['SILENT_CHOKING'],
    preFillSign: 'silentChoking',
    directTrigger: true,
    isAbsenceEmergency: true,
    coachTrigger: 'choking',
    patterns: [
      /\b(choking|choked|silent\s+choking|food\s+stuck\s+in\s+throat|cannot\s+cough|can't\s+cough|airway\s+blocked|windpipe\s+blocked)\b/i,
      /\b(gala\s+(band|atak|choke)|gale\s+me\s+(atak|phas)|ghasa\s+(band|atak|adak)|ghashat\s+(atak|adak)|khana\s+atak)\b/i,
      /(गला\s*(बंद|अटक|फंस)|गले\s*में\s*(अटक|फंस)|घसा\s*(बंद|अडक)|घशात\s*(अडक|अटक)|अन्न\s*अडक)/,
    ],
  },
  {
    id: 'massive_bleeding',
    category: 'trauma',
    weight: 0.96,
    flags: ['MASSIVE_HEMORRHAGE'],
    preFillSign: 'massiveArterialBleed',
    directTrigger: true,
    isAbsenceEmergency: false,
    coachTrigger: 'bleeding',
    patterns: [
      /\b(spurting\s+blood|blood\s+spurting|pooling\s+blood|heavy\s+bleeding|severe\s+bleeding|massive\s+bleeding|uncontrolled\s+bleeding|bleeding\s+heavily|arterial\s+bleed|pouring\s+blood)\b/i,
      /\b(zyada\s+khoon|bahut\s+khoon|khoon\s+(beh|ruk\s+nahi|pichkari)|khup\s+rakt|rakt\s+(wahat|thambat\s+nahi|usalt))\b/i,
      /(ज़्यादा\s*खून|ज्यादा\s*खून|बहुत\s*खून|खून\s*नहीं\s*रुक|खूप\s*रक्त|रक्तस्त्राव|रक्त\s*थांबत\s*नाही)/,
    ],
  },

  // --- NEURO (BE-FAST + DEPTH) ---
  {
    id: 'neuro_speech',
    category: 'neuro',
    weight: 0.85,
    flags: ['BEFAST_CUE'],
    preFillSign: 'speech',
    directTrigger: true,
    isAbsenceEmergency: true,
    patterns: [
      /\b(slurred\s+speech|cannot\s+speak|can't\s+speak|unable\s+to\s+speak|trouble\s+speaking|garbled\s+speech|aphasia|speech\s+slur)\b/i,
      /\b(bol\s+nahi\s+(pa|sakta|sakti|raha)|bolta\s+yet\s+nahi|bolnyat\s+adkhal|awaaz\s+(atak|ladkhada)|jubaan\s+ladkhada)\b/i,
      /(बोल\s*नहीं\s*(पा|सक)|बोलता\s*येत\s*नाही|बोलण्यात\s*अडखळ|आवाज\s*लड़खड़ा|बोबडी\s*वळ)/,
    ],
  },
  {
    id: 'neuro_face_arm',
    category: 'neuro',
    weight: 0.88,
    flags: ['BEFAST_CUE'],
    preFillSign: 'arm',
    directTrigger: true,
    isAbsenceEmergency: true,
    patterns: [
      /\b(one\s+side\s+(weak|weakness|numb|paralys|paralyz)|arm\s+(weak|weakness|numb|drift)|sudden\s+weakness|stroke|paralysis|lakwa|pakshaghat)\b/i,
      /\b(ek\s+(baaju|taraf|haath)\s+(kamzor|sunn|band|ashakt)|haath\s+uth\s+nahi|haat\s+uchalta\s+yet\s+nahi)\b/i,
      /(एक\s*(तरफ|बाजू|हाथ)\s*(कमज़ोर|सुन्न|अशक्त)|लकवा|पक्षाघात|स्ट्रोक)/,
    ],
  },
  {
    id: 'neuro_face_specific',
    category: 'neuro',
    weight: 0.85,
    flags: ['BEFAST_CUE'],
    preFillSign: 'face',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(face\s+droop|facial\s+droop|mouth\s+crooked|smile\s+uneven|chehra\s+(tedha|vakda|latak)|muh\s+tedha)\b/i,
      /(चेहरा\s*(टेढ़ा|वाकडा|लटक)|मुंह\s*टेढ़ा|तोंड\s*वाकडे)/,
    ],
  },
  {
    id: 'neuro_balance_eyes',
    category: 'neuro',
    weight: 0.72,
    flags: ['BEFAST_CUE'],
    preFillSign: 'balance',
    directTrigger: false,
    isAbsenceEmergency: false,
    patterns: [
      /\b(sudden\s+dizziness|loss\s+of\s+balance|can't\s+walk\s+straight|double\s+vision|sudden\s+vision\s+loss|blurred\s+vision\s+sudden)\b/i,
      /\b(chakkar\s+(aa|gir)|chal\s+nahi\s+pa|chalata\s+yet\s+nahi|aankh\s+se\s+dhundhla|disat\s+nahi)\b/i,
      /(चक्कर|संतुलन\s*(बिगड़|जा)|दिसत\s*नाही|धुंधला\s*दिख)/,
    ],
  },
  {
    id: 'neuro_seizure',
    category: 'neuro',
    weight: 0.9,
    flags: ['ACTIVE_SEIZURE_CUE'],
    preFillSign: 'activeSeizure',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(seizure|fitting|fits|convulsion|shaking\s+uncontrollably|epilepsy\s+attack)\b/i,
      /\b(mirgi|daura\s+pad|jhatke\s+aa|fit\s+aali|jhatka\s+yet)\b/i,
      /(मिर्गी|झटके\s*आ|फिट\s*आल|आकडी)/,
    ],
  },
  {
    id: 'neuro_headache',
    category: 'neuro',
    weight: 0.78,
    flags: ['HEMORRHAGIC_HEADACHE_CUE'],
    preFillSign: 'worstHeadacheNeckStiff',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(worst\s+headache|thunderclap\s+headache|severe\s+sudden\s+headache|stiff\s+neck\s+headache)\b/i,
      /\b(bahut\s+tez\s+sar\s+dard|sir\s+phat\s+raha|khup\s+doke\s+dukht)\b/i,
      /(असहनीय\s*सिरदर्द|खूप\s*डोकेदुखी|सिर\s*फट\s*रहा)/,
    ],
  },

  // --- CARDIAC ---
  {
    id: 'cardiac_chest_pain',
    category: 'cardiac',
    weight: 0.88,
    flags: ['CHEST_PAIN_CUE'],
    preFillSign: 'chestPainPressure',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(chest\s+(pain|pressure|tightness|heaviness|crushing|squeezing)|heart\s+attack|pain\s+in\s+(left\s+arm|jaw)\s+chest)\b/i,
      /\b(dil\s+ka\s+daura|chhati\s*(me|mein|madhe|t)?\s*(dard|dukht|bharipan|jakdan|dabav)|sine\s+me\s+dard|hridayvikar)\b/i,
      /(दिल\s*का\s*दौरा|सीने\s*में\s*(दर्द|भारीपन|जकड़न)|छाती\s*(में|त)\s*(दर्द|दुख|दडपण|जडपणा)|हृदयविकार)/,
    ],
  },
  {
    id: 'cardiac_shock_sweat',
    category: 'cardiac',
    weight: 0.72,
    flags: ['CARDIOGENIC_SHOCK_CUE'],
    preFillSign: 'coldSweatNauseaFaint',
    directTrigger: false,
    isAbsenceEmergency: false,
    patterns: [
      /\b(cold\s+sweat|clammy\s+skin|sweating\s+profusely|pale\s+and\s+sweating|feeling\s+faint)\b/i,
      /\b(thanda\s+pasina|thand\s+gham|ghabrah?at\s+pasina)\b/i,
      /(ठंडा\s*पसीना|थंड\s*घाम|घबराहट)/,
    ],
  },

  // --- AIRWAY ---
  {
    id: 'airway_cyanosis_severe',
    category: 'airway',
    weight: 0.9,
    flags: ['HYPOXIA_CYANOSIS_CUE'],
    preFillSign: 'cyanosisOrNoSentences',
    directTrigger: true,
    isAbsenceEmergency: true,
    patterns: [
      /\b(blue\s+lips|turning\s+blue|cyanosis|can't\s+breathe|cannot\s+breathe|unable\s+to\s+breathe|struggling\s+to\s+breathe|severe\s+breathlessness|asthma\s+attack)\b/i,
      /\b(neele\s+honth|honth\s+neele|oth\s+nile|saans\s+lene\s+me\s+(takleef|dikkat)|shwas\s+gheta\s+yet\s+nahi|dam\s+lag)\b/i,
      /(नीले\s*होंठ|होंठ\s*नीले|ओठ\s*निळे|सांस\s*लेने\s*में\s*(तकलीफ|दिक्कत)|श्वास\s*घेता\s*येत\s*नाही|दम\s*लाग)/,
    ],
  },
  {
    id: 'airway_anaphylaxis',
    category: 'airway',
    weight: 0.88,
    flags: ['ANAPHYLAXIS_CUE'],
    preFillSign: 'anaphylaxisAirwaySwelling',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(anaphylaxis|tongue\s+swelling|swollen\s+tongue|lip\s+swelling|throat\s+swelling|allergic\s+reaction\s+breathing|hives\s+swelling|wheezing\s+swelling)\b/i,
      /\b(jeebh\s+suj|honth\s+suj|gala\s+suj|jibh\s+suj|allergy\s+sujan)\b/i,
      /(जीभ\s*(सूज|फूल)|होंठ\s*सूज|गला\s*सूज|जिभेवर\s*सूज|ओठ\s*सुज)/,
    ],
  },
  {
    id: 'airway_drowning_smoke',
    category: 'airway',
    weight: 0.86,
    flags: ['DROWNING_SMOKE_CUE'],
    preFillSign: 'drowningOrSmoke',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(drowning|drowned|pulled\s+from\s+water|smoke\s+inhalation|inhaled\s+smoke|gas\s+leak\s+choking)\b/i,
      /\b(paani\s+me\s+doob|panyat\s+bud|dhua\s+bhar|dhur\s+gela)\b/i,
      /(डूब\s*(गया|गेल)|धुआं\s*भर|धूर\s*गेल)/,
    ],
  },

  // --- TRAUMA ---
  {
    id: 'trauma_accident_cspine',
    category: 'trauma',
    weight: 0.86,
    flags: ['CSPINE_ACCIDENT_CUE'],
    preFillSign: 'cSpineOrHighEnergy',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(road\s+accident|bike\s+accident|car\s+crash|hit\s+by\s+(car|truck|bus)|fell\s+from\s+(height|roof|balcony)|spine\s+injury|neck\s+injury|broken\s+bone)\b/i,
      /\b(accident\s+hua|apghat|gadi\s+takkar|chhat\s+se\s+gir|unchavarun\s+pad|gardan\s+chot|manakya)\b/i,
      /(दुर्घटना|एक्सीडेंट|अपघात|छत\s*से\s*गिर|उंचावरून\s*पड|रीढ़|मणक्या)/,
    ],
  },
  {
    id: 'trauma_head_injury',
    category: 'trauma',
    weight: 0.84,
    flags: ['HEAD_TRAUMA_CUE'],
    preFillSign: 'severeHeadInjury',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(head\s+injury|hit\s+head|head\s+bleeding|skull\s+fracture|vomiting\s+after\s+fall|unequal\s+pupils)\b/i,
      /\b(sar\s+(me|pe)\s+chot|sar\s+phat|dokyala\s+mar|doke\s+phut)\b/i,
      /(सिर\s*(में|पर)\s*चोट|सिर\s*फट|डोक्याला\s*मार|डोके\s*फुट)/,
    ],
  },
  {
    id: 'trauma_burns',
    category: 'trauma',
    weight: 0.86,
    flags: ['MAJOR_BURNS_CUE'],
    preFillSign: 'majorBurns',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(severe\s+burn|major\s+burn|fire\s+burn|acid\s+burn|electric\s+shock|electrocuted|burnt\s+badly)\b/i,
      /\b(aag\s+se\s+jal|jal\s+gaya|bhajl|current\s+lag|bijli\s+jhatka|shok\s+lag)\b/i,
      /(आग\s*से\s*जल|जल\s*गया|भाजले|करंट\s*लग|वीज\s*धक्का)/,
    ],
  },
  {
    id: 'trauma_snakebite',
    category: 'trauma',
    weight: 0.9,
    flags: ['SNAKEBITE_CUE'],
    preFillSign: 'snakebite',
    directTrigger: true,
    isAbsenceEmergency: false,
    patterns: [
      /\b(snake\s*bite|bitten\s+by\s+snake|cobra\s+bite|viper\s+bite|krait\s+bite)\b/i,
      /\b(saap\s*(ne\s+)?(kata|das|chav)|sarpadansh)\b/i,
      /(सांप\s*(ने\s*)?(काटा|डसा)|साप\s*चाव|सर्पदंश)/,
    ],
  },
];

const CLARIFIER_BANK: readonly ClarifierDefinition[] = [
  {
    id: 'q_unresponsive_breathing',
    tier: 0,
    targetCategory: 'cardiac',
    discriminates: ['cardiac', 'airway', 'neuro'],
    mapsToSign: 'unresponsiveNotBreathing',
    yesWeight: 0.98,
    yesFlags: ['POSSIBLE_ARREST'],
    coachOnYes: 'cpr',
    prompts: {
      en: 'Are they unresponsive AND not breathing normally (or only gasping)?',
      hi: 'क्या वे बेहोश हैं और सामान्य रूप से सांस नहीं ले रहे (या हांफ रहे हैं)?',
      mr: 'ते बेशुद्ध आहेत आणि सामान्य श्वास घेत नाहीत (किंवा फक्त धाप लागत आहे) का?',
    },
  },
  {
    id: 'q_silent_choking_or_blue',
    tier: 0,
    targetCategory: 'airway',
    discriminates: ['airway'],
    mapsToSign: 'silentChoking',
    yesWeight: 0.95,
    yesFlags: ['SILENT_CHOKING'],
    coachOnYes: 'choking',
    prompts: {
      en: 'Are they choking silently (cannot cough/speak) or turning blue?',
      hi: 'क्या उनका गला अटका है (खांस/बोल नहीं पा रहे) या होंठ नीले पड़ रहे हैं?',
      mr: 'त्यांचा घसा अडकला आहे (खोकता/बोलता येत नाही) किंवा ओठ निळे पडत आहेत का?',
    },
  },
  {
    id: 'q_massive_bleed',
    tier: 0,
    targetCategory: 'trauma',
    discriminates: ['trauma'],
    mapsToSign: 'massiveArterialBleed',
    yesWeight: 0.95,
    yesFlags: ['MASSIVE_HEMORRHAGE'],
    coachOnYes: 'bleeding',
    prompts: {
      en: 'Is blood spurting or pooling heavily from a wound?',
      hi: 'क्या घाव से बहुत तेज़ी से या लगातार बहुत ज़्यादा खून बह रहा है?',
      mr: 'जखमेतून रक्त जोरात उसळून किंवा खूप जास्त वाहत आहे का?',
    },
  },
  {
    id: 'q_chest_pain_sweat',
    tier: 1,
    targetCategory: 'cardiac',
    discriminates: ['cardiac'],
    mapsToSign: 'chestPainPressure',
    yesWeight: 0.88,
    yesFlags: ['CHEST_PAIN_CUE'],
    prompts: {
      en: 'Do they have chest pain, pressure, tightness, or cold sweats?',
      hi: 'क्या सीने में दर्द, भारीपन, जकड़न या ठंडा पसीना आ रहा है?',
      mr: 'छातीत दुखणे, दडपण, जडपणा किंवा थंड घाम येत आहे का?',
    },
  },
  {
    id: 'q_befast_neuro',
    tier: 1,
    targetCategory: 'neuro',
    discriminates: ['neuro'],
    mapsToSign: 'face',
    yesWeight: 0.88,
    yesFlags: ['BEFAST_CUE'],
    prompts: {
      en: 'Did one side of their face droop, arm go weak, or speech suddenly slur?',
      hi: 'क्या अचानक चेहरा एक तरफ टेढ़ा हुआ, हाथ कमज़ोर हुआ, या बोलने में लड़खड़ाहट हुई?',
      mr: 'अचानक चेहरा एका बाजूला वाकडा झाला, हात अशक्त झाला किंवा बोलणे अडखळले का?',
    },
  },
  {
    id: 'q_breathing_distress',
    tier: 1,
    targetCategory: 'airway',
    discriminates: ['airway'],
    mapsToSign: 'cyanosisOrNoSentences',
    yesWeight: 0.88,
    yesFlags: ['HYPOXIA_CYANOSIS_CUE'],
    prompts: {
      en: 'Are they struggling to breathe, wheezing, or having lip/tongue swelling?',
      hi: 'क्या सांस लेने में बहुत तकलीफ, घरघराहट, या होंठ/जीभ में सूजन है?',
      mr: 'श्वास घेण्यास खूप त्रास, घरघर किंवा ओठ/जिभेवर सूज आहे का?',
    },
  },
  {
    id: 'q_injury_accident_bite',
    tier: 1,
    targetCategory: 'trauma',
    discriminates: ['trauma'],
    mapsToSign: 'cSpineOrHighEnergy',
    yesWeight: 0.86,
    yesFlags: ['CSPINE_ACCIDENT_CUE'],
    prompts: {
      en: 'Was there a road accident, fall, head hit, major burn, or snakebite?',
      hi: 'क्या सड़क दुर्घटना, गिरना, सिर में चोट, जलना या सांप का काटना हुआ है?',
      mr: 'अपघात, पडणे, डोक्याला मार, मोठे भाजणे किंवा साप चावणे झाले आहे का?',
    },
  },
];

function stripControlRange(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    out += code <= 0x1f || code === 0x7f ? ' ' : (text[i] ?? '');
  }
  return out;
}

function foldPhonetics(text: string): string {
  const phoneticMap: ReadonlyArray<[RegExp, string]> = [
    [/\b(chaati|chati)\b/g, 'chhati'],
    [/\b(sans|saas|saansh)\b/g, 'saans'],
    [/\b(shwaas|shvas)\b/g, 'shwas'],
    [/\b(khun)\b/g, 'khoon'],
    [/\b(nahin|naahi|nai)\b/g, 'nahi'],
    [/\b(behoshi)\b/g, 'behosh'],
    [/\b(saamp)\b/g, 'saap'],
  ];
  let out = text;
  for (const [pattern, replacement] of phoneticMap) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const NON_SYMPTOM_CHAR_RE = /[^a-z0-9\p{Script=Devanagari}'\s]/gu;

function cleanSymptomFragment(fragment: string): string {
  return foldPhonetics(
    fragment.replace(NON_SYMPTOM_CHAR_RE, ' ').replace(/\s+/g, ' ').trim(),
  );
}

/** Strips HTML tags, ASCII control chars, and normalizes Devanagari + Hinglish text. */
export function normalizeSymptomText(raw: string): string {
  if (typeof raw !== 'string') return '';
  const stripped = stripControlRange(raw.slice(0, MAX_FREE_TEXT_LENGTH))
    .replace(/<[^>]*>/g, ' ')
    .normalize('NFKC')
    .toLowerCase();

  return cleanSymptomFragment(stripped);
}

/**
 * Splits raw symptom text into clause fragments before punctuation is dropped so
 * "no chest pain, arm weakness" isolates pre-negation to its own clause.
 */
function extractNormalizedClauses(raw: string): string[] {
  if (typeof raw !== 'string') return [];
  const cleaned = stripControlRange(raw.slice(0, MAX_FREE_TEXT_LENGTH))
    .replace(/<[^>]*>/g, ' ')
    .normalize('NFKC')
    .toLowerCase();

  return cleaned
    .split(/[,.;!?\n]+|\b(?:but|par|lekin|pan)\b/i)
    .map(cleanSymptomFragment)
    .filter((clause) => clause.length > 0);
}

function isNegatedByContext(
  clause: string,
  matchIndex: number,
  matchLength: number,
): boolean {
  const before = clause.slice(Math.max(0, matchIndex - 28), matchIndex);
  const beforeTokens = before.trim().split(/\s+/).slice(-3).join(' ');
  if (EN_PRE_NEGATION.test(beforeTokens)) return true;

  const after = clause.slice(
    matchIndex + matchLength,
    matchIndex + matchLength + 28,
  );
  const afterTokens = after.trim().split(/\s+/).slice(0, 3).join(' ');
  if (INDIC_POST_NEGATION.test(afterTokens)) return true;

  return false;
}

function matchRuleAcrossClauses(
  clauses: readonly string[],
  rule: LexiconRule,
): boolean {
  for (const clause of clauses) {
    for (const pattern of rule.patterns) {
      const globalPattern = new RegExp(
        pattern.source,
        pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`,
      );
      let match = globalPattern.exec(clause);
      while (match !== null) {
        if (rule.isAbsenceEmergency) return true;
        if (!isNegatedByContext(clause, match.index, match[0].length)) {
          return true;
        }
        match = globalPattern.exec(clause);
      }
    }
  }
  return false;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function isValidUnitNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
}

interface SanitizedPrior {
  scores: Record<EmergencyCategory, number>;
  detectedFlags: string[];
  confidence: number;
}

/** Untrusted external AI payload hardening. */
function sanitizeOnlinePrior(
  raw: SymptomAssistPrior | null | undefined,
): SanitizedPrior | null {
  if (!raw || typeof raw !== 'object') return null;
  if (!isValidUnitNumber(raw.confidence) || raw.confidence === 0) return null;

  const scores: Record<EmergencyCategory, number> = {
    airway: 0,
    cardiac: 0,
    neuro: 0,
    trauma: 0,
  };
  let hasAnyValidScore = false;
  if (raw.scores && typeof raw.scores === 'object') {
    for (const c of CATEGORIES) {
      const val = (raw.scores as Record<string, unknown>)[c];
      if (isValidUnitNumber(val)) {
        scores[c] = val;
        if (val > 0) hasAnyValidScore = true;
      }
    }
  }

  const detectedFlags: string[] = [];
  if (Array.isArray(raw.detectedFlags)) {
    for (const flag of raw.detectedFlags) {
      if (typeof flag === 'string' && ALLOWLISTED_CLINICAL_FLAGS.has(flag)) {
        if (!detectedFlags.includes(flag)) detectedFlags.push(flag);
      }
    }
  }

  if (!hasAnyValidScore && detectedFlags.length === 0) return null;

  return {
    scores,
    detectedFlags,
    confidence: raw.confidence,
  };
}

function noisyOr(a: number, b: number): number {
  return 1 - (1 - a) * (1 - b);
}

function resolveCoachPriority(
  triggers: Set<'cpr' | 'choking' | 'bleeding'>,
  isInfant: boolean,
): CoachMode {
  if (triggers.has('cpr')) return isInfant ? 'cpr_infant' : 'cpr_adult';
  if (triggers.has('choking')) {
    return isInfant ? 'choking_infant' : 'choking_adult';
  }
  if (triggers.has('bleeding')) return 'bleeding_tourniquet';
  return 'none';
}

function setPreFill(
  map: Partial<Record<string, 'yes' | 'unsure'>>,
  key: string,
  val: 'yes' | 'unsure',
): void {
  if (map[key] === 'yes') return;
  map[key] = val;
}

function selectClarifiers(
  fusedScores: Record<EmergencyCategory, number>,
  rankedCats: EmergencyCategory[],
  answered: Partial<Record<string, ClarifierAnswer>>,
  preFill: Partial<Record<string, 'yes' | 'unsure'>>,
  language: SupportedLanguage,
  hasCollapseOrLowSignal: boolean,
  confirmedBreathingNormal: boolean,
): SymptomClarifierQuestion[] {
  const topCat = rankedCats[0] ?? 'airway';
  const secondCat = rankedCats[1] ?? 'cardiac';
  const topScore = fusedScores[topCat];

  const candidates = CLARIFIER_BANK.filter((q) => {
    if (answered[q.id] !== undefined) return false;
    if (preFill[q.mapsToSign] === 'yes') return false;
    if (confirmedBreathingNormal && q.id === 'q_unresponsive_breathing') {
      return false;
    }
    return true;
  });

  const scored = candidates.map((q) => {
    let utility = 0;

    if (
      q.id === 'q_unresponsive_breathing' &&
      (hasCollapseOrLowSignal || topScore < 0.65)
    ) {
      utility += 100;
    } else if (q.tier === 0 && topScore < 0.4) {
      utility += 40;
    }

    if (q.targetCategory === topCat) utility += 30 + fusedScores[topCat] * 20;
    if (q.targetCategory === secondCat) {
      utility += 28 + fusedScores[secondCat] * 20;
    }

    if (topScore === 0) {
      if (q.id === 'q_chest_pain_sweat') utility += 25;
      if (q.id === 'q_befast_neuro') utility += 22;
      if (q.id === 'q_breathing_distress') utility += 18;
    }

    return { q, utility };
  });

  scored.sort((a, b) => {
    if (b.utility !== a.utility) return b.utility - a.utility;
    if (a.q.tier !== b.q.tier) return a.q.tier - b.q.tier;
    return a.q.id.localeCompare(b.q.id);
  });

  return scored.slice(0, 3).map(({ q }) => ({
    id: q.id,
    targetCategory: q.targetCategory,
    mapsToSign: q.mapsToSign,
    prompt: q.prompts[language],
    tier: q.tier,
  }));
}

/**
 * Algorithm #3 — Conservative Multi-Prior Symptom Fusion Lattice (CMP-SFL).
 * Pure, deterministic multilingual symptom classifier with monotonic server-AI
 * prior fusion and instant life-threat coach overrides.
 */
export function evaluateCMPSFL(
  input: SymptomFusionInput,
): SymptomFusionDecision {
  const normalizedText = normalizeSymptomText(input.freeText);
  const clauses = extractNormalizedClauses(input.freeText);
  const language: SupportedLanguage = input.language ?? 'en';
  const clarifierAnswers = input.clarifierAnswers ?? {};

  const isInfant: boolean =
    input.ageGroup === 'infant_under_1' ||
    INFANT_PATTERNS.some((p) => p.test(normalizedText));

  const confirmedBreathingNormal = BREATHING_NORMAL_PATTERNS.some((p) =>
    p.test(normalizedText),
  );

  const offlineScores: Record<EmergencyCategory, number> = {
    airway: 0,
    cardiac: 0,
    neuro: 0,
    trauma: 0,
  };

  const flagSet = new Set<string>();
  const coachTriggers = new Set<'cpr' | 'choking' | 'bleeding'>();
  const preFill: Partial<Record<string, 'yes' | 'unsure'>> = {};

  let hasDirectRedFlag = false;
  let hasUnresponsiveCue = false;

  if (isInfant) flagSet.add('PEDIATRIC_INFANT_CUE');

  // --- 1. OFFLINE MULTILINGUAL LATTICE EVALUATION ---
  if (clauses.length > 0) {
    for (const rule of LEXICON_RULES) {
      if (!matchRuleAcrossClauses(clauses, rule)) continue;

      offlineScores[rule.category] = noisyOr(
        offlineScores[rule.category],
        rule.weight,
      );
      for (const flag of rule.flags) flagSet.add(flag);
      if (rule.directTrigger) hasDirectRedFlag = true;
      if (rule.preFillSign) setPreFill(preFill, rule.preFillSign, 'yes');
      if (rule.coachTrigger) coachTriggers.add(rule.coachTrigger);
      if (rule.id === 'unresponsive_collapse') hasUnresponsiveCue = true;
    }
  }

  // Handle unconscious/collapse without breathing confirmation -> CPR safety bypass
  if (hasUnresponsiveCue) {
    if (
      confirmedBreathingNormal ||
      clarifierAnswers.q_unresponsive_breathing === 'no'
    ) {
      offlineScores.neuro = noisyOr(offlineScores.neuro, 0.88);
      setPreFill(preFill, 'droppedResponsiveness', 'yes');
      hasDirectRedFlag = true;
    } else {
      flagSet.add('POSSIBLE_ARREST');
      setPreFill(preFill, 'unresponsiveNotBreathing', 'yes');
      coachTriggers.add('cpr');
    }
  }

  // --- 2. CLARIFIER ANSWERS INTEGRATION ---
  let answeredCount = 0;
  let anyClarifierUnsure = false;

  for (const def of CLARIFIER_BANK) {
    const answer = clarifierAnswers[def.id];
    if (!answer) continue;
    answeredCount += 1;

    if (answer === 'yes') {
      offlineScores[def.targetCategory] = noisyOr(
        offlineScores[def.targetCategory],
        def.yesWeight,
      );
      for (const f of def.yesFlags) flagSet.add(f);
      setPreFill(preFill, def.mapsToSign, 'yes');
      hasDirectRedFlag = true;
      if (def.coachOnYes) coachTriggers.add(def.coachOnYes);
    } else if (answer === 'unsure') {
      anyClarifierUnsure = true;
      offlineScores[def.targetCategory] = noisyOr(
        offlineScores[def.targetCategory],
        0.45,
      );
      setPreFill(preFill, def.mapsToSign, 'unsure');
    }
  }

  // --- 3. MONOTONIC ONLINE AI PRIOR FUSION (Invariant I2) ---
  const sanitizedPrior = sanitizeOnlinePrior(input.onlinePrior);
  const source: FusionSource = sanitizedPrior
    ? 'gemini_fused'
    : 'offline_lattice';

  const fusedScores: Record<EmergencyCategory, number> = {
    airway: round4(offlineScores.airway),
    cardiac: round4(offlineScores.cardiac),
    neuro: round4(offlineScores.neuro),
    trauma: round4(offlineScores.trauma),
  };

  if (sanitizedPrior) {
    for (const c of CATEGORIES) {
      const aiContrib =
        sanitizedPrior.scores[c] *
        sanitizedPrior.confidence *
        AI_MAX_WEIGHT_FACTOR;
      const raised = noisyOr(offlineScores[c], aiContrib);
      fusedScores[c] = round4(Math.max(offlineScores[c], raised));
    }

    for (const flag of sanitizedPrior.detectedFlags) {
      flagSet.add(flag);
      if (flag === 'POSSIBLE_ARREST') coachTriggers.add('cpr');
      if (flag === 'SILENT_CHOKING') coachTriggers.add('choking');
      if (flag === 'MASSIVE_HEMORRHAGE') coachTriggers.add('bleeding');
    }
  }

  // --- 4. CATEGORY RANKING & OVERLAP DETECTION ---
  const rankedCats = [...CATEGORIES].sort((a, b) => {
    if (fusedScores[b] !== fusedScores[a]) {
      return fusedScores[b] - fusedScores[a];
    }
    return CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b);
  });

  const instantCoachOverride = resolveCoachPriority(coachTriggers, isInfant);

  let primaryCategory: EmergencyCategory = rankedCats[0] ?? 'airway';
  if (
    instantCoachOverride === 'cpr_adult' ||
    instantCoachOverride === 'cpr_infant'
  ) {
    if (
      fusedScores.airway <= fusedScores.cardiac &&
      fusedScores.trauma <= fusedScores.cardiac
    ) {
      primaryCategory = 'cardiac';
    }
  }

  const secondaryCandidate = rankedCats.find((c) => c !== primaryCategory);
  const secondaryCategory =
    secondaryCandidate &&
    fusedScores[secondaryCandidate] >= 0.45 &&
    fusedScores[primaryCategory] - fusedScores[secondaryCandidate] <= 0.3
      ? secondaryCandidate
      : undefined;

  const topScore = fusedScores[primaryCategory];
  const secondScore = secondaryCandidate ? fusedScores[secondaryCandidate] : 0;
  const margin = round4(topScore - secondScore);

  // --- 5. ACTION MODE & CLARIFIER RESOLUTION ---
  let actionMode: SymptomActionMode;
  let nextClarifierQuestions: SymptomClarifierQuestion[] = [];
  let redFlagFallbackTriggered = false;

  if (instantCoachOverride !== 'none') {
    actionMode = 'LAUNCH_COACH_NOW';
  } else if (
    topScore >= 0.65 &&
    (margin >= 0.18 || (hasDirectRedFlag && !secondaryCategory))
  ) {
    actionMode = 'START_CATEGORY_TRIAGE';
  } else if (answeredCount >= 3 || (anyClarifierUnsure && answeredCount >= 2)) {
    actionMode = 'CONSERVATIVE_ESCALATE';
    redFlagFallbackTriggered = true;
    flagSet.add('AMBIGUOUS_FALLBACK_ESCALATION');
  } else {
    nextClarifierQuestions = selectClarifiers(
      fusedScores,
      rankedCats,
      clarifierAnswers,
      preFill,
      language,
      hasUnresponsiveCue || topScore < 0.4,
      confirmedBreathingNormal,
    );
    if (nextClarifierQuestions.length > 0) {
      actionMode = 'ASK_CLARIFIER';
      redFlagFallbackTriggered = topScore < 0.4;
      if (redFlagFallbackTriggered)
        flagSet.add('AMBIGUOUS_FALLBACK_ESCALATION');
    } else {
      actionMode = 'CONSERVATIVE_ESCALATE';
      redFlagFallbackTriggered = true;
      flagSet.add('AMBIGUOUS_FALLBACK_ESCALATION');
    }
  }

  const confidence = round4(
    Math.min(
      1,
      Math.max(
        topScore,
        sanitizedPrior ? sanitizedPrior.confidence * topScore : 0,
      ),
    ),
  );

  const detectedFlags = Array.from(flagSet);
  const hasPreFill = Object.keys(preFill).length > 0;

  return {
    fusedScores,
    primaryCategory,
    ...(secondaryCategory ? { secondaryCategory } : {}),
    detectedFlags,
    instantCoachOverride,
    actionMode,
    nextClarifierQuestions,
    confidence,
    source,
    ...(hasPreFill ? { suggestedPreFillSigns: preFill } : {}),
    redFlagFallbackTriggered,
  };
}

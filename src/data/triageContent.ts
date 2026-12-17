import type {
  AcuityTier,
  CoachMode,
  EmergencyCategory,
  HospitalCapability,
} from '../types/emergency';
import type { Language } from '../types/stroke';

export interface TriageStepSpec {
  id: string;
  signKey: string;
  title: string;
  prompt: string;
  helper?: string;
}

export interface LkwPreset {
  id: string;
  label: string;
  minutes: number | null;
}

export interface CoachStepCopy {
  title: string;
  badge: string;
  targetRateLabel: string;
  depthGuide: string;
  steps: readonly string[];
  stopWarning: string;
  becomeUnresponsiveCta?: string;
}

export interface TriageUiBundle {
  categoryHeaders: Record<
    EmergencyCategory,
    { title: string; subtitle: string; instantCoachLabel?: string }
  >;
  contextBar: {
    ageLabel: string;
    adultChild: string;
    infantUnder1: string;
    callerModeLabel: string;
    withPatient: string;
    aloneMode: string;
    voiceLabel: string;
    voiceOn: string;
    voiceOff: string;
    lkwLabel: string;
    thinnersLabel: string;
    thinnersYes: string;
    thinnersNo: string;
    thinnersUnknown: string;
    skipToCpr: string;
  };
  lkwPresets: readonly LkwPreset[];
  wizardNav: {
    stepOf: string;
    back: string;
    finish: string;
    stopDoNotHeading: string;
    goodSamaritanLine: string;
  };
  stepsByCategory: Record<EmergencyCategory, readonly TriageStepSpec[]>;
  escalation: {
    tiers: Record<AcuityTier, string>;
    call108Now: string;
    sbarLabel: string;
    launchCoachCta: string;
    deteriorationTitle: string;
    deteriorationPrompt: string;
    deteriorationCta: string;
    deteriorationTimerLabel: string;
    monitorTitle: string;
    monitorBody: string;
    recheckCta: string;
    preferPmjayToggle: string;
    transferTrapBadge: string;
    pmjayBadge: string;
    govtFreeBadge: string;
    capabilities: Record<HospitalCapability, string>;
  };
  coach: {
    ageSwitchHint: string;
    soundOn: string;
    soundOff: string;
    pauseBeat: string;
    resumeBeat: string;
    beatsLabel: string;
    elapsedLabel: string;
    cyclePromptAdult: string;
    cyclePromptInfant: string;
    tqTitle: string;
    tqRecordCta: string;
    tqRecordedAt: string;
    findCapableErsCta: string;
    backToTriage: string;
    modes: Record<Exclude<CoachMode, 'none'>, CoachStepCopy>;
  };
  symptomAssistant: {
    title: string;
    subtitle: string;
    close: string;
    inputLabel: string;
    inputPlaceholder: string;
    analyzeCta: string;
    quickExamplesLabel: string;
    quickExamples: readonly string[];
    sourceOffline: string;
    sourceAiFused: string;
    overlapPrefix: string;
    clarifierHeading: string;
    fallbackBanner: string;
    coachUrgentHeading: string;
    launchCoachNowCta: string;
    startProtocolCta: string;
    resetCta: string;
  };
}

export const TRIAGE_UI_COPY: Record<Language, TriageUiBundle> = {
  en: {
    categoryHeaders: {
      neuro: {
        title: 'Stroke & Brain (BE-FAST)',
        subtitle: 'Check signs calmly — one question at a time',
      },
      cardiac: {
        title: 'Chest Pain & Collapse',
        subtitle: 'Screen cardiac arrest first, then acute heart signs',
        instantCoachLabel: 'Not breathing? -> Start CPR',
      },
      airway: {
        title: 'Airway & Breathing',
        subtitle: 'Identify silent choking, swelling, or severe hypoxia',
        instantCoachLabel: 'Silent choking? -> Start Choking Aid',
      },
      trauma: {
        title: 'Heavy Bleeding & Injury',
        subtitle: 'Stop severe bleeding, protect spine, avoid snakebite harm',
        instantCoachLabel: 'Spurting blood? -> Pressure & Tourniquet',
      },
    },
    contextBar: {
      ageLabel: 'Age',
      adultChild: 'Adult / Child',
      infantUnder1: 'Infant < 1 yr',
      callerModeLabel: 'Caller',
      withPatient: 'With patient',
      aloneMode: 'I am alone',
      voiceLabel: 'Voice',
      voiceOn: 'Voice ON',
      voiceOff: 'Voice OFF',
      lkwLabel: 'Onset / LKW',
      thinnersLabel: 'Blood thinners?',
      thinnersYes: 'Yes',
      thinnersNo: 'No',
      thinnersUnknown: 'Unsure',
      skipToCpr: 'Not breathing? CPR',
    },
    lkwPresets: [
      { id: 'u1h', label: '< 1 hr', minutes: 45 },
      { id: 'u45', label: '1–4.5 hr', minutes: 150 },
      { id: 'e9', label: '4.5–9 hr', minutes: 360 },
      { id: 'l24', label: '9–24 hr', minutes: 720 },
      { id: 'unk', label: 'Unknown', minutes: null },
    ],
    wizardNav: {
      stepOf: 'Step {current} of {total}',
      back: 'Back',
      finish: 'View Emergency Action',
      stopDoNotHeading: 'STOP — DO NOT',
      goodSamaritanLine:
        'Good Samaritan Law (Sec. 134A MVA): Helpers are legally protected with zero police detention or ER deposit liability.',
    },
    stepsByCategory: {
      neuro: [
        {
          id: 'n_balance',
          signKey: 'balance',
          title: 'Balance (B)',
          prompt: 'Sudden loss of balance, dizziness, or trouble walking?',
          helper: 'Check if they stumble or tilt to one side suddenly.',
        },
        {
          id: 'n_eyes',
          signKey: 'eyes',
          title: 'Eyes (E)',
          prompt: 'Sudden blurred, double, or lost vision in one or both eyes?',
          helper: 'Hold up fingers and ask if they see them clearly.',
        },
        {
          id: 'n_face',
          signKey: 'face',
          title: 'Face (F)',
          prompt:
            'Does one side of the face droop or look uneven when smiling?',
        },
        {
          id: 'n_arm',
          signKey: 'arm',
          title: 'Arm (A)',
          prompt: 'Does one arm drift downward, feel weak, or feel numb?',
          helper: 'Ask them to lift both arms for 10 seconds.',
        },
        {
          id: 'n_speech',
          signKey: 'speech',
          title: 'Speech (S)',
          prompt: 'Is speech slurred, garbled, or are they unable to speak?',
        },
        {
          id: 'n_depth_critical',
          signKey: 'droppedResponsiveness',
          title: 'Responsiveness & Breathing',
          prompt: 'Are they fainted, hard to wake up, or breathing abnormally?',
          helper: 'If unresponsive and not breathing, start CPR immediately.',
        },
        {
          id: 'n_headache_seizure',
          signKey: 'worstHeadacheNeckStiff',
          title: 'Severe Headache or Fit',
          prompt: 'Sudden worst headache of life, stiff neck, or active fits?',
        },
      ],
      cardiac: [
        {
          id: 'c_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'Consciousness & Breathing',
          prompt: 'Are they unresponsive AND not breathing (or only gasping)?',
          helper: 'Yes launches the 110 BPM CPR Coach right away.',
        },
        {
          id: 'c_chest',
          signKey: 'chestPainPressure',
          title: 'Chest Pain or Pressure',
          prompt:
            'Crushing pain, tightness, or pressure in chest, jaw, back, or left arm?',
        },
        {
          id: 'c_sweat',
          signKey: 'coldSweatNauseaFaint',
          title: 'Cold Sweats or Fainting',
          prompt: 'Sudden cold sweat, nausea, dizziness, or fainting?',
        },
        {
          id: 'c_breath',
          signKey: 'acuteBreathlessnessAtRest',
          title: 'Breathlessness at Rest',
          prompt: 'Sudden shortness of breath even while sitting or resting?',
        },
        {
          id: 'c_shock',
          signKey: 'shockPaleClammy',
          title: 'Shock / Clammy Skin',
          prompt: 'Extremely pale, cold/clammy skin, or severe weakness?',
        },
      ],
      airway: [
        {
          id: 'a_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'Consciousness & Breathing',
          prompt: 'Have they collapsed unresponsive AND stopped breathing?',
          helper: 'Yes launches the 110 BPM CPR Coach immediately.',
        },
        {
          id: 'a_choking',
          signKey: 'silentChoking',
          title: 'Silent Choking',
          prompt:
            'Choking silently — unable to cough, speak, cry, or move air?',
          helper: 'Yes opens immediate Adult/Infant Choking Coach.',
        },
        {
          id: 'a_cough',
          signKey: 'forcefulCoughing',
          title: 'Forceful Coughing',
          prompt: 'Are they still coughing forcefully on their own?',
          helper: 'Never slap the back while someone coughs strongly.',
        },
        {
          id: 'a_anaphylaxis',
          signKey: 'anaphylaxisAirwaySwelling',
          title: 'Swelling / Allergy Reaction',
          prompt:
            'Swollen lips, tongue, or throat, hives, or wheezing after food/sting/drug?',
        },
        {
          id: 'a_hypoxia',
          signKey: 'cyanosisOrNoSentences',
          title: 'Severe Distress / Blue Lips',
          prompt: 'Blue/gray lips or too breathless to finish one sentence?',
        },
        {
          id: 'a_drowning',
          signKey: 'drowningOrSmoke',
          title: 'Drowning or Smoke Inhalation',
          prompt: 'Pulled from water or inhaled heavy smoke / chemical fumes?',
        },
      ],
      trauma: [
        {
          id: 't_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'Consciousness & Breathing',
          prompt: 'Are they unresponsive AND not breathing normally?',
        },
        {
          id: 't_bleed',
          signKey: 'massiveArterialBleed',
          title: 'Life-Threatening Bleeding',
          prompt: 'Is blood spurting, pooling fast, or soaking through cloth?',
          helper: 'Yes launches Bleeding Pressure & Tourniquet Timer.',
        },
        {
          id: 't_cspine',
          signKey: 'cSpineOrHighEnergy',
          title: 'Crash, Fall or Spine Risk',
          prompt:
            'High-speed road crash, fall from height, or neck/spine pain?',
        },
        {
          id: 't_impaled',
          signKey: 'penetratingOrImpaled',
          title: 'Deep Wound / Embedded Object',
          prompt: 'Deep chest/belly wound or any embedded object still inside?',
        },
        {
          id: 't_head',
          signKey: 'severeHeadInjury',
          title: 'Severe Head Trauma',
          prompt:
            'Hit head with vomiting, confusion, unequal pupils, or drowsiness?',
        },
        {
          id: 't_burns',
          signKey: 'majorBurns',
          title: 'Major or Airway Burns',
          prompt:
            'Large burn, facial/airway burn, acid/chemical, or electrical shock?',
        },
        {
          id: 't_snake',
          signKey: 'snakebite',
          title: 'Snakebite',
          prompt: 'Known or suspected snakebite?',
          helper: 'Do NOT cut, suck, or tourniquet a snakebite.',
        },
      ],
    },
    escalation: {
      tiers: {
        RESUSCITATION_IMMEDIATE: 'RESUSCITATION IMMEDIATE',
        HYPERACUTE_SPECIALTY: 'HYPERACUTE SPECIALTY',
        URGENT_STABILIZATION: 'URGENT STABILIZATION',
        OBSERVE_CONSERVATIVE: 'LOW SUSPICION — MONITOR',
      },
      call108Now: 'Call 108 Ambulance Now',
      sbarLabel: 'ER Clinical Briefing',
      launchCoachCta: 'Open Live Action Coach',
      deteriorationTitle: '3-Minute Deterioration Check',
      deteriorationPrompt:
        'Has the patient stopped breathing or become unresponsive?',
      deteriorationCta: 'Start 110 BPM CPR Now',
      deteriorationTimerLabel: 'Active Crisis Timer',
      monitorTitle: 'No Critical Red Flags Reported',
      monitorBody:
        'Stay closely with the person. If new chest pain, weakness, slurred speech, breathing trouble, or unresponsiveness appears, call 108 immediately.',
      recheckCta: 'Re-run Symptom Check',
      preferPmjayToggle: 'Prioritize Govt / PM-JAY',
      transferTrapBadge: 'Transfer-Trap Risk',
      pmjayBadge: 'PM-JAY',
      govtFreeBadge: 'Govt Free ER',
      capabilities: {
        stroke_center: 'Stroke CT',
        thrombectomy_24x7: '24x7 Thrombectomy',
        cath_lab_24x7: '24x7 Cath Lab',
        respiratory_icu: 'Respiratory ICU',
        trauma_level_1: 'Trauma Level-1',
        stabilization_basic: 'Stabilization ER',
      },
    },
    coach: {
      ageSwitchHint: 'Verify patient age for safe depth & technique:',
      soundOn: 'Sound ON',
      soundOff: 'Sound OFF',
      pauseBeat: 'Pause Beat',
      resumeBeat: 'Resume 110 BPM',
      beatsLabel: 'Compressions',
      elapsedLabel: 'Elapsed',
      cyclePromptAdult: 'Push hard & fast (5–6 cm), let chest fully recoil.',
      cyclePromptInfant:
        '2-finger / 2-thumb compressions (~4 cm, 1/3 chest depth). Gentle recoil.',
      tqTitle: 'Tourniquet Application Timer',
      tqRecordCta: 'Mark TQ Applied Time Now',
      tqRecordedAt: 'TQ Applied at',
      findCapableErsCta: 'Find Nearest Capable ERs',
      backToTriage: 'View Escalation Plan',
      modes: {
        cpr_adult: {
          title: 'Adult / Child CPR Coach',
          badge: '110 BPM Metronome',
          targetRateLabel: '100–120 compressions / min (locked 110 BPM)',
          depthGuide:
            'Place heel of one hand center of chest, other hand on top. Push 5–6 cm deep.',
          steps: [
            'Call 108 on speakerphone now and confirm scene is safe.',
            'Kneel beside chest; place heel of hand on center of breastbone.',
            'Lock elbows and push straight down cleanly to each beat.',
            'Allow chest to rise completely between compressions — do not lean.',
          ],
          stopWarning:
            'Do NOT stop chest compressions unless 108 takes over or patient breathes/moves clearly.',
        },
        cpr_infant: {
          title: 'Infant (< 1 yr) CPR Coach',
          badge: 'Pediatric 110 BPM',
          targetRateLabel: '110 BPM gentle infant compressions',
          depthGuide:
            'Use 2 fingers (alone) or 2 thumbs encircling chest just below nipple line (~4 cm).',
          steps: [
            'Keep infant flat on a firm surface; support head gently in neutral position.',
            'Place 2 fingers just below the nipple line at the center of the chest.',
            'Press gently ~4 cm deep (about 1/3 chest depth) on each beat.',
            'If trained in rescue breaths: give 30 compressions, then 2 gentle puffs.',
          ],
          stopWarning:
            'Do NOT press with full adult weight or heel of hand on an infant chest.',
        },
        choking_adult: {
          title: 'Adult / Child Choking Coach',
          badge: 'Airway Clearance',
          targetRateLabel: '5 Back Blows -> 5 Abdominal Thrusts',
          depthGuide:
            'Stand behind and slightly to the side; support chest when delivering back blows.',
          steps: [
            'Lean person forward; deliver 5 sharp blows between shoulder blades with heel of hand.',
            'Check if object came out. If not, stand behind and wrap arms around waist.',
            'Make a fist just above the belly button; give 5 quick inward-and-upward thrusts.',
            'Repeat 5 back blows + 5 abdominal thrusts until object clears or 108 arrives.',
          ],
          stopWarning:
            'Do NOT perform blind finger sweeps inside the mouth (pushes object deeper).',
          becomeUnresponsiveCta: 'Collapsed / Unresponsive? -> Start CPR Now',
        },
        choking_infant: {
          title: 'Infant (< 1 yr) Choking Coach',
          badge: 'Infant Airway Safety',
          targetRateLabel: '5 Back Blows -> 5 Chest Thrusts',
          depthGuide:
            'Hold infant face-down along your forearm supporting jaw (not throat), head lower than chest.',
          steps: [
            'Support jaw and lay infant face-down along your forearm, head lower than chest.',
            'Give 5 firm back blows between shoulder blades with heel of your hand.',
            'Turn infant face-up supporting head/neck along your thigh/forearm.',
            'Give 5 chest thrusts using 2 fingers just below nipple line. Repeat cycle.',
          ],
          stopWarning:
            'STOP — NEVER perform abdominal thrusts (Heimlich) on an infant under 1 year (risk of organ injury).',
          becomeUnresponsiveCta: 'Infant Unresponsive? -> Start Infant CPR Now',
        },
        bleeding_tourniquet: {
          title: 'Severe Bleeding & Tourniquet Coach',
          badge: 'Hemorrhage Control',
          targetRateLabel: 'Constant Direct Pressure',
          depthGuide:
            'Press hard directly onto bleeding source with clean cloth/gauze while prepping tourniquet if on limb.',
          steps: [
            'Press firmly with both hands over clean cloth directly on the wound.',
            'If blood soaks through, stack fresh cloth ON TOP — never lift original pad.',
            'For life-threatening limb bleeding not stopped by pressure: wrap tourniquet 5–8 cm ABOVE wound (not on joint).',
            'Tighten until bright red spurting stops and mark exact application time below.',
          ],
          stopWarning:
            'Do NOT remove soaked bandages or loosen a tourniquet once bleeding stops — write the time for ER doctors.',
        },
      },
    },
    symptomAssistant: {
      title: 'Symptom Assistant',
      subtitle:
        'Describe what you see — works 100% offline with conservative safety',
      close: 'Close',
      inputLabel: 'Symptoms or observations',
      inputPlaceholder: 'e.g., chest pain, face droop, choking, heavy bleeding',
      analyzeCta: 'Analyze',
      quickExamplesLabel: 'Quick examples',
      quickExamples: [
        'Chest pain and cold sweat',
        'Face drooping, slurred speech',
        'Cannot cough or choking',
        'Heavy spurting blood from leg',
      ],
      sourceOffline: 'Offline Deterministic Lattice',
      sourceAiFused: 'Offline Lattice + Server AI Prior',
      overlapPrefix: 'Possible overlap with',
      clarifierHeading: 'Answer 1 quick check to route safely',
      fallbackBanner:
        'Ambiguous symptoms — defaulting conservatively. Call 108 if unsure or worsening.',
      coachUrgentHeading: 'Immediate Action Required',
      launchCoachNowCta: 'Open Live Action Coach Now',
      startProtocolCta: 'Start Guided Check',
      resetCta: 'Clear & Reset',
    },
  },
  hi: {
    categoryHeaders: {
      neuro: {
        title: 'स्ट्रोक और मस्तिष्क (BE-FAST)',
        subtitle: 'एक समय में एक सवाल — शांति से जांच करें',
      },
      cardiac: {
        title: 'सीने में दर्द और बेहोशी',
        subtitle: 'पहले सांस/हृदय गति जांचें, फिर दिल के लक्षण',
        instantCoachLabel: 'सांस नहीं चल रही? -> CPR शुरू करें',
      },
      airway: {
        title: 'सांस और गला अटकना',
        subtitle: 'गला बंद होना, सूजन या गंभीर सांस की तकलीफ पहचानें',
        instantCoachLabel: 'गला बंद है? -> चोकिंग गाइड खोलें',
      },
      trauma: {
        title: 'तेज़ खून बहना और चोट',
        subtitle: 'खून रोकें, रीढ़ सुरक्षित रखें, सर्पदंश सुरक्षा अपनाएं',
        instantCoachLabel: 'तेज़ खून? -> दबाव और टूर्निकेट गाइड',
      },
    },
    contextBar: {
      ageLabel: 'उम्र',
      adultChild: 'वयस्क / बच्चा',
      infantUnder1: 'शिशु < 1 वर्ष',
      callerModeLabel: 'स्थिति',
      withPatient: 'मरीज़ के पास',
      aloneMode: 'मैं अकेला हूँ',
      voiceLabel: 'आवाज़',
      voiceOn: 'आवाज़ चालू',
      voiceOff: 'आवाज़ बंद',
      lkwLabel: 'शुरुआत / LKW',
      thinnersLabel: 'खून पतला करने की दवा?',
      thinnersYes: 'हाँ',
      thinnersNo: 'नहीं',
      thinnersUnknown: 'पता नहीं',
      skipToCpr: 'सांस बंद? CPR',
    },
    lkwPresets: [
      { id: 'u1h', label: '< 1 घंटा', minutes: 45 },
      { id: 'u45', label: '1–4.5 घंटे', minutes: 150 },
      { id: 'e9', label: '4.5–9 घंटे', minutes: 360 },
      { id: 'l24', label: '9–24 घंटे', minutes: 720 },
      { id: 'unk', label: 'पता नहीं', minutes: null },
    ],
    wizardNav: {
      stepOf: 'चरण {current} / {total}',
      back: 'पीछे',
      finish: 'आपातकालीन कदम देखें',
      stopDoNotHeading: 'रुकें — ऐसा न करें',
      goodSamaritanLine:
        'गुड समैरिटन कानून (मोटर वाहन अधिनियम धारा 134A): मददगार को पुलिस पूछताछ या अस्पताल जमा से कानूनी सुरक्षा है।',
    },
    stepsByCategory: {
      neuro: [
        {
          id: 'n_balance',
          signKey: 'balance',
          title: 'संतुलन (B)',
          prompt: 'अचानक संतुलन बिगड़ना, चक्कर आना या चलने में कठिनाई?',
        },
        {
          id: 'n_eyes',
          signKey: 'eyes',
          title: 'आँखें (E)',
          prompt: 'एक या दोनों आँखों से अचानक धुंधला, दोहरा या दिखना बंद होना?',
        },
        {
          id: 'n_face',
          signKey: 'face',
          title: 'चेहरा (F)',
          prompt: 'मुस्कुराने पर चेहरे का एक तरफ झुकना या टेढ़ा दिखना?',
        },
        {
          id: 'n_arm',
          signKey: 'arm',
          title: 'हाथ (A)',
          prompt: 'क्या एक हाथ नीचे झुकता है, कमज़ोर या सुन्न लगता है?',
        },
        {
          id: 'n_speech',
          signKey: 'speech',
          title: 'बोली (S)',
          prompt: 'बोलने में लड़खड़ाहट, अस्पष्ट बोली या बोल न पाना?',
        },
        {
          id: 'n_depth_critical',
          signKey: 'droppedResponsiveness',
          title: 'होश और सांस',
          prompt: 'क्या वे बेहोश हैं, जाग नहीं रहे, या असामान्य सांस ले रहे हैं?',
        },
        {
          id: 'n_headache_seizure',
          signKey: 'worstHeadacheNeckStiff',
          title: 'तीव्र सिरदर्द या झटके',
          prompt: 'असहनीय अचानक सिरदर्द, गर्दन अकड़ना या मिर्गी के झटके?',
        },
      ],
      cardiac: [
        {
          id: 'c_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'होश और सांस',
          prompt: 'क्या वे बेहोश हैं और सामान्य सांस नहीं ले रहे (या हांफ रहे हैं)?',
          helper: 'हाँ चुनने पर 110 BPM CPR कोच तुरंत खुलेगा।',
        },
        {
          id: 'c_chest',
          signKey: 'chestPainPressure',
          title: 'सीने में दर्द या दबाव',
          prompt: 'सीने, जबड़े, पीठ या बाएँ हाथ में जकड़न, दबाव या तेज़ दर्द?',
        },
        {
          id: 'c_sweat',
          signKey: 'coldSweatNauseaFaint',
          title: 'ठंडा पसीना या चक्कर',
          prompt: 'अचानक ठंडा पसीना, जी मिचलाना, चक्कर या बेहोशी?',
        },
        {
          id: 'c_breath',
          signKey: 'acuteBreathlessnessAtRest',
          title: 'आराम में सांस फूलना',
          prompt: 'बैठे-बैठे अचानक सांस फूलने लगना?',
        },
        {
          id: 'c_shock',
          signKey: 'shockPaleClammy',
          title: 'अत्यधिक कमज़ोरी / ठंडी त्वचा',
          prompt: 'बहुत पीलापन, ठंडी-पसीनेदार त्वचा या भारी कमज़ोरी?',
        },
      ],
      airway: [
        {
          id: 'a_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'होश और सांस',
          prompt: 'क्या वे बेहोश होकर सांस लेना बंद कर चुके हैं?',
        },
        {
          id: 'a_choking',
          signKey: 'silentChoking',
          title: 'गला अटकना (साइलेंट चोकिंग)',
          prompt: 'क्या गला पूरी तरह अटका है — खांस, बोल या रो नहीं पा रहे?',
        },
        {
          id: 'a_cough',
          signKey: 'forcefulCoughing',
          title: 'ज़ोर से खांसना',
          prompt: 'क्या वे खुद ज़ोर से खांस पा रहे हैं?',
          helper: 'ज़ोर से खांसते समय पीठ पर थपथपाएं नहीं।',
        },
        {
          id: 'a_anaphylaxis',
          signKey: 'anaphylaxisAirwaySwelling',
          title: 'सूजन / गंभीर एलर्जी',
          prompt: 'दवा/खाने/डंक के बाद होंठ, जीभ या गले में सूजन, चकत्ते या घरघराहट?',
        },
        {
          id: 'a_hypoxia',
          signKey: 'cyanosisOrNoSentences',
          title: 'नीले होंठ / सांस संकट',
          prompt: 'होंठ नीले पड़ रहे हैं या एक वाक्य बोलने लायक सांस नहीं है?',
        },
        {
          id: 'a_drowning',
          signKey: 'drowningOrSmoke',
          title: 'डूबना या धुआं अंदर जाना',
          prompt: 'पानी में डूबने से निकाला गया या घना धुआं अंदर गया?',
        },
      ],
      trauma: [
        {
          id: 't_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'होश और सांस',
          prompt: 'क्या वे बेहोश हैं और सामान्य सांस नहीं ले रहे?',
        },
        {
          id: 't_bleed',
          signKey: 'massiveArterialBleed',
          title: 'गंभीर रक्तस्राव',
          prompt: 'क्या खून तेज़ धार से निकल रहा है या कपड़ा जल्दी भीग रहा है?',
        },
        {
          id: 't_cspine',
          signKey: 'cSpineOrHighEnergy',
          title: 'दुर्घटना / रीढ़ चोट',
          prompt: 'तेज़ सड़क दुर्घटना, ऊंचाई से गिरना या गर्दन/पीठ में दर्द?',
        },
        {
          id: 't_impaled',
          signKey: 'penetratingOrImpaled',
          title: 'गहरा घाव / चुभी वस्तु',
          prompt: 'छाती/पेट में गहरा घाव या शरीर में कोई वस्तु धंसी हुई है?',
        },
        {
          id: 't_head',
          signKey: 'severeHeadInjury',
          title: 'सिर की गंभीर चोट',
          prompt: 'सिर में चोट के बाद उल्टी, भ्रम, सुस्ती या पुतली असमान है?',
        },
        {
          id: 't_burns',
          signKey: 'majorBurns',
          title: 'गंभीर जलना / करंट',
          prompt: 'बड़ा जलना, चेहरे/सांस मार्ग का जलना, तेज़ाब या बिजली करंट?',
        },
        {
          id: 't_snake',
          signKey: 'snakebite',
          title: 'सर्पदंश (सांप काटना)',
          prompt: 'सांप के काटने की पुष्टि या संदेह?',
          helper: 'घाव को काटें, चूसें या पट्टी से कसकर न बांधें।',
        },
      ],
    },
    escalation: {
      tiers: {
        RESUSCITATION_IMMEDIATE: 'तत्काल पुनर्जीवन (RESUSCITATION)',
        HYPERACUTE_SPECIALTY: 'अति-तीव्र विशेषज्ञ केंद्र',
        URGENT_STABILIZATION: 'तत्काल स्थिरीकरण',
        OBSERVE_CONSERVATIVE: 'कम संदेह — निगरानी रखें',
      },
      call108Now: 'अभी 108 एम्बुलेंस कॉल करें',
      sbarLabel: 'ER डॉक्टर ब्रीफिंग',
      launchCoachCta: 'लाइव एक्शन कोच खोलें',
      deteriorationTitle: '3-मिनट स्थिति जांच',
      deteriorationPrompt: 'क्या मरीज़ की सांस रुक गई है या वे बेहोश हो गए हैं?',
      deteriorationCta: 'अभी 110 BPM CPR शुरू करें',
      deteriorationTimerLabel: 'सक्रिय संकट टाइमर',
      monitorTitle: 'कोई गंभीर लाल संकेत नहीं मिले',
      monitorBody:
        'मरीज़ के पास रहें। यदि नया सीने दर्द, कमज़ोरी, बोलने में दिक्कत या बेहोशी दिखे तो तुरंत 108 कॉल करें।',
      recheckCta: 'लक्षण फिर जांचें',
      preferPmjayToggle: 'सरकारी / PM-JAY प्राथमिकता',
      transferTrapBadge: 'ट्रांसफर जोखिम',
      pmjayBadge: 'PM-JAY',
      govtFreeBadge: 'सरकारी मुफ्त ER',
      capabilities: {
        stroke_center: 'स्ट्रोक CT',
        thrombectomy_24x7: '24x7 थ्रॉम्बेक्टॉमी',
        cath_lab_24x7: '24x7 कैथ लैब',
        respiratory_icu: 'रेस्पिरेटरी ICU',
        trauma_level_1: 'ट्रॉमा लेवल-1',
        stabilization_basic: 'आपात स्थिरीकरण',
      },
    },
    coach: {
      ageSwitchHint: 'सही गहराई के लिए उम्र चुनें:',
      soundOn: 'आवाज़ चालू',
      soundOff: 'आवाज़ बंद',
      pauseBeat: 'बीट रोकें',
      resumeBeat: '110 BPM शुरू करें',
      beatsLabel: 'दबाव गिनती',
      elapsedLabel: 'समय',
      cyclePromptAdult: '5–6 सेमी गहरा दबाएं और छाती को पूरा ऊपर आने दें।',
      cyclePromptInfant: '2 उंगली या 2 अंगूठे से हल्का (~4 सेमी) दबाएं।',
      tqTitle: 'टूर्निकेट समय टाइमर',
      tqRecordCta: 'टूर्निकेट समय अभी दर्ज करें',
      tqRecordedAt: 'टूर्निकेट समय',
      findCapableErsCta: 'सक्षम अस्पताल देखें',
      backToTriage: 'आपातकालीन योजना देखें',
      modes: {
        cpr_adult: {
          title: 'वयस्क / बच्चा CPR कोच',
          badge: '110 BPM मेट्रोनोम',
          targetRateLabel: '100–120 दबाव / मिनट (110 BPM)',
          depthGuide: 'छाती के बीच में हथेली रखें। हर बीट पर 5–6 सेमी नीचे दबाएं।',
          steps: [
            '108 को स्पीकरफोन पर रखें और जगह सुरक्षित सुनिश्चित करें।',
            'छाती के बीचों-बीच एक हथेली रखें और दूसरी हाथ से लॉक करें।',
            'कोहनी सीधी रखकर हर बीट पर मज़बूती से दबाएं।',
            'हर दबाव के बाद छाती को पूरा ऊपर उठने दें।',
          ],
          stopWarning: '108 टीम आने या स्पष्ट सांस लौटने तक छाती दबाना बंद न करें।',
        },
        cpr_infant: {
          title: 'शिशु (< 1 वर्ष) CPR कोच',
          badge: 'शिशु 110 BPM',
          targetRateLabel: '110 BPM कोमल शिशु दबाव',
          depthGuide: 'निप्पल लाइन के ठीक नीचे केवल 2 उंगलियों से ~4 सेमी दबाएं।',
          steps: [
            'शिशु को सख्त सतह पर सीधा लिटाएं; सिर सामान्य स्थिति में रखें।',
            'छाती के बीच निप्पल लाइन के ठीक नीचे 2 उंगलियां रखें।',
            'हर बीट पर ~4 सेमी (छाती की 1/3 गहराई) कोमलता से दबाएं।',
            'प्रशिक्षित हों तो 30 दबाव के बाद 2 हल्की सांस दें।',
          ],
          stopWarning: 'शिशु पर वयस्क जैसा पूरा भार या हथेली का भारी दबाव न डालें।',
        },
        choking_adult: {
          title: 'गला अटकने का कोच (वयस्क)',
          badge: 'वायुमार्ग खोलें',
          targetRateLabel: '5 पीठ थपथपाहट -> 5 पेट दबाव',
          depthGuide: 'मरीज़ को आगे झुकाकर कंधों के बीच 5 तेज़ थपथपाहट दें।',
          steps: [
            'आगे झुकाकर कंधे की हड्डियों के बीच हथेली से 5 तेज़ थपथपाहट दें।',
            'पीछे खड़े होकर नाभि के ठीक ऊपर मुट्ठी रखें।',
            'अंदर और ऊपर की ओर 5 झटकेदार पेट दबाव दें।',
            'राहत मिलने या 108 आने तक 5+5 दोहराएं।',
          ],
          stopWarning: 'मुंह के अंदर अंधाधुंध उंगली न डालें — चीज़ और भीतर जा सकती है।',
          becomeUnresponsiveCta: 'बेहोश हो जाएं तो -> अभी CPR शुरू करें',
        },
        choking_infant: {
          title: 'शिशु (< 1 वर्ष) चोकिंग कोच',
          badge: 'शिशु सुरक्षित विधि',
          targetRateLabel: '5 पीठ थपथपाहट -> 5 छाती दबाव',
          depthGuide: 'शिशु को बांह पर उल्टा लिटाएं, जबड़ा सहारें, सिर नीचे रखें।',
          steps: [
            'बांह पर जबड़ा सहारकर शिशु को पेट के बल सिर नीचे रखते हुए पकड़ें।',
            'कंधों के बीच हथेली से 5 सधी थपथपाहट दें।',
            'गर्दन सहारते हुए सीधा पलटें।',
            'निप्पल लाइन के नीचे 2 उंगलियों से 5 छाती दबाव दें।',
          ],
          stopWarning: 'रुकें — 1 साल से छोटे शिशु के पेट पर कभी दबाव (हाइमलिच) न डालें!',
          becomeUnresponsiveCta: 'शिशु बेहोश हो तो -> शिशु CPR शुरू करें',
        },
        bleeding_tourniquet: {
          title: 'तेज़ रक्तस्राव और टूर्निकेट कोच',
          badge: 'खून रोकें',
          targetRateLabel: 'लगातार सीधा दबाव',
          depthGuide: 'साफ कपड़े से घाव पर दोनों हाथों से सीधा और मज़बूत दबाव डालें।',
          steps: [
            'साफ कपड़े से घाव पर सीधा ज़ोरदार दबाव बनाएं रखें।',
            'कपड़ा भीगे तो ऊपर नया कपड़ा रखें — पहला कपड़ा न हटाएं।',
            'हाथ/पैर से धार वाला खून न रुके तो घाव से 5–8 सेमी ऊपर टूर्निकेट बांधें।',
            'खून रुकने तक कसें और नीचे सटीक समय दर्ज करें।',
          ],
          stopWarning: 'भीगा कपड़ा न उतारें और खून रुकने के बाद टूर्निकेट ढीला न करें।',
        },
      },
    },
    symptomAssistant: {
      title: 'लक्षण सहायक',
      subtitle: 'जो दिख रहा है लिखें — 100% ऑफलाइन सुरक्षित जांच',
      close: 'बंद करें',
      inputLabel: 'लक्षण लिखें',
      inputPlaceholder: 'जैसे: छाती में दर्द, मुंह टेढ़ा, गला अटकना, तेज़ खून',
      analyzeCta: 'जांचें',
      quickExamplesLabel: 'त्वरित उदाहरण',
      quickExamples: [
        'छाती में दर्द और ठंडा पसीना',
        'चेहरा टेढ़ा, बोल नहीं पा रहे',
        'गला बंद, खांस नहीं पा रहे',
        'पैर से तेज़ खून बह रहा है',
      ],
      sourceOffline: 'ऑफलाइन डिटरमिनिस्टिक इंजन',
      sourceAiFused: 'ऑफलाइन इंजन + सर्वर AI प्राथमिकता',
      overlapPrefix: 'संभावित ओवरलैप:',
      clarifierHeading: 'सही मार्ग के लिए 1 त्वरित उत्तर दें',
      fallbackBanner:
        'लक्षण अस्पष्ट हैं — सुरक्षित एहतियात सक्रिय। संदेह हो तो तुरंत 108 कॉल करें।',
      coachUrgentHeading: 'तत्काल लाइव मदद आवश्यक',
      launchCoachNowCta: 'अभी लाइव एक्शन कोच खोलें',
      startProtocolCta: 'गाइडेड जांच शुरू करें',
      resetCta: 'साफ़ करें',
    },
  },
  mr: {
    categoryHeaders: {
      neuro: {
        title: 'स्ट्रोक व मेंदू (BE-FAST)',
        subtitle: 'एका वेळी एक प्रश्न — शांतपणे तपासणी करा',
      },
      cardiac: {
        title: 'छातीत दुखणे व कोसळणे',
        subtitle: 'आधी श्वास तपासा, नंतर हृदय लक्षणे',
        instantCoachLabel: 'श्वास बंद आहे का? -> CPR सुरू करा',
      },
      airway: {
        title: 'श्वसन व घसा अडकणे',
        subtitle: 'घसा बंद होणे, सूज किंवा तीव्र श्वास त्रास ओळखा',
        instantCoachLabel: 'घसा अडकला आहे? -> चोकिंग मदत उघडा',
      },
      trauma: {
        title: 'तीव्र रक्तस्त्राव व दुखापत',
        subtitle: 'रक्तस्त्राव थांबवा, पाठीचा कणा सांभाळा, सर्पदंश सुरक्षा',
        instantCoachLabel: 'तीव्र रक्तस्त्राव? -> दाब व टूर्निकेट टाइमर',
      },
    },
    contextBar: {
      ageLabel: 'वय',
      adultChild: 'प्रौढ / मूल',
      infantUnder1: 'बाळ < 1 वर्ष',
      callerModeLabel: 'स्थिती',
      withPatient: 'रुग्णाजवळ',
      aloneMode: 'मी एकटा आहे',
      voiceLabel: 'आवाज',
      voiceOn: 'आवाज चालू',
      voiceOff: 'आवाज बंद',
      lkwLabel: 'सुरुवात / LKW',
      thinnersLabel: 'रक्त पातळ गोळी?',
      thinnersYes: 'होय',
      thinnersNo: 'नाही',
      thinnersUnknown: 'माहित नाही',
      skipToCpr: 'श्वास बंद? CPR',
    },
    lkwPresets: [
      { id: 'u1h', label: '< 1 तास', minutes: 45 },
      { id: 'u45', label: '1–4.5 तास', minutes: 150 },
      { id: 'e9', label: '4.5–9 तास', minutes: 360 },
      { id: 'l24', label: '9–24 तास', minutes: 720 },
      { id: 'unk', label: 'माहित नाही', minutes: null },
    ],
    wizardNav: {
      stepOf: 'पायरी {current} / {total}',
      back: 'मागे',
      finish: 'तातडीची कृती पहा',
      stopDoNotHeading: 'थांबा — असे करू नका',
      goodSamaritanLine:
        'गुड समॅरिटन कायदा (मोटार वाहन कायदा कलम 134A): मदत करणाऱ्यांना पोलीस त्रास किंवा रुग्णालय डिपॉझिट बंधनातून कायदेशीर संरक्षण आहे.',
    },
    stepsByCategory: {
      neuro: [
        {
          id: 'n_balance',
          signKey: 'balance',
          title: 'तोल (B)',
          prompt: 'अचानक तोल जाणे, चक्कर येणे किंवा चालण्यात अडचण?',
        },
        {
          id: 'n_eyes',
          signKey: 'eyes',
          title: 'डोळे (E)',
          prompt: 'एका किंवा दोन्ही डोळ्यांनी अचानक धूसर, दुहेरी किंवा दिसणे बंद?',
        },
        {
          id: 'n_face',
          signKey: 'face',
          title: 'चेहरा (F)',
          prompt: 'हसताना चेहरा एका बाजूला झुकतो किंवा वाकडा दिसतो का?',
        },
        {
          id: 'n_arm',
          signKey: 'arm',
          title: 'हात (A)',
          prompt: 'एक हात खाली झुकतो, अशक्त किंवा सुन्न वाटतो का?',
        },
        {
          id: 'n_speech',
          signKey: 'speech',
          title: 'बोलणे (S)',
          prompt: 'बोलणे अडखळते, अस्पष्ट येते किंवा बोलताच येत नाही का?',
        },
        {
          id: 'n_depth_critical',
          signKey: 'droppedResponsiveness',
          title: 'शुद्ध व श्वास',
          prompt: 'ते बेशुद्ध आहेत, उठत नाहीत किंवा श्वास असामान्य आहे का?',
        },
        {
          id: 'n_headache_seizure',
          signKey: 'worstHeadacheNeckStiff',
          title: 'तीव्र डोकेदुखी किंवा झटका',
          prompt: 'असह्य अचानक डोकेदुखी, मान ताठ होणे किंवा फिट्स येत आहेत का?',
        },
      ],
      cardiac: [
        {
          id: 'c_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'शुद्ध व श्वास',
          prompt: 'ते बेशुद्ध आहेत आणि सामान्य श्वास घेत नाहीत का?',
          helper: 'होय निवडल्यास 110 BPM CPR कोच लगेच सुरू होतो.',
        },
        {
          id: 'c_chest',
          signKey: 'chestPainPressure',
          title: 'छातीत दुखणे / दडपण',
          prompt: 'छाती, जबडा, पाठ किंवा डाव्या हातात तीव्र दुखणे किंवा दडपण?',
        },
        {
          id: 'c_sweat',
          signKey: 'coldSweatNauseaFaint',
          title: 'थंड घाम किंवा भोवळ',
          prompt: 'अचानक थंड घाम, मळमळ, चक्कर किंवा भोवळ आली का?',
        },
        {
          id: 'c_breath',
          signKey: 'acuteBreathlessnessAtRest',
          title: 'विश्रांतीत धाप लागणे',
          prompt: 'बसल्या जागी अचानक श्वास घ्यायला त्रास होत आहे का?',
        },
        {
          id: 'c_shock',
          signKey: 'shockPaleClammy',
          title: 'थंड चिकट त्वचा / शॉक',
          prompt: 'चेहरा खूप पांढरा, त्वचा थंड-घामट किंवा तीव्र अशक्तपणा?',
        },
      ],
      airway: [
        {
          id: 'a_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'शुद्ध व श्वास',
          prompt: 'ते बेशुद्ध होऊन श्वास घेणे थांबले आहे का?',
        },
        {
          id: 'a_choking',
          signKey: 'silentChoking',
          title: 'घसा पूर्ण अडकणे',
          prompt: 'खोकता, बोलता किंवा रडता येत नाही अशी शांत गुदमरणे?',
        },
        {
          id: 'a_cough',
          signKey: 'forcefulCoughing',
          title: 'जोरात खोकणे',
          prompt: 'ते स्वतः जोरात खोकू शकत आहेत का?',
          helper: 'जोरात खोकताना पाठीवर मारू नका.',
        },
        {
          id: 'a_anaphylaxis',
          signKey: 'anaphylaxisAirwaySwelling',
          title: 'सूज / तीव्र ऍलर्जी',
          prompt: 'अन्न/औषध/दंशानंतर ओठ, जीभ किंवा घशावर सूज किंवा घरघर?',
        },
        {
          id: 'a_hypoxia',
          signKey: 'cyanosisOrNoSentences',
          title: 'निळे ओठ / तीव्र दम',
          prompt: 'ओठ निळे पडत आहेत किंवा पूर्ण वाक्य बोलण्याइतका श्वास नाही?',
        },
        {
          id: 'a_drowning',
          signKey: 'drowningOrSmoke',
          title: 'पाण्यात बुडणे / धूर',
          prompt: 'पाण्यातून बाहेर काढले किंवा दाट धूर/वायू आत गेला?',
        },
      ],
      trauma: [
        {
          id: 't_arrest',
          signKey: 'unresponsiveNotBreathing',
          title: 'शुद्ध व श्वास',
          prompt: 'ते बेशुद्ध आहेत आणि सामान्य श्वास घेत नाहीत का?',
        },
        {
          id: 't_bleed',
          signKey: 'massiveArterialBleed',
          title: 'तीव्र रक्तस्त्राव',
          prompt: 'रक्त जोरात उसळून किंवा पट्टी पटकन भिजेल इतके वाहत आहे का?',
        },
        {
          id: 't_cspine',
          signKey: 'cSpineOrHighEnergy',
          title: 'अपघात / पाठीचा कणा',
          prompt: 'वेगवान अपघात, उंचावरून पडणे किंवा मान/पाठीत दुखणे?',
        },
        {
          id: 't_impaled',
          signKey: 'penetratingOrImpaled',
          title: 'खोल जखम / अडकलेली वस्तू',
          prompt: 'छाती/पोटात खोल जखम किंवा शरीरात वस्तू अडकलेली आहे का?',
        },
        {
          id: 't_head',
          signKey: 'severeHeadInjury',
          title: 'डोक्याला गंभीर मार',
          prompt: 'डोक्याला मार लागून उलटी, गोंधळ, सुस्ती किंवा बाहुली असमान?',
        },
        {
          id: 't_burns',
          signKey: 'majorBurns',
          title: 'मोठे भाजणे / विजेचा धक्का',
          prompt: 'मोठे भाजणे, चेहरा/श्वासमार्ग भाजणे, ऍसिड किंवा करंट?',
        },
        {
          id: 't_snake',
          signKey: 'snakebite',
          title: 'सर्पदंश (साप चावणे)',
          prompt: 'साप चावला आहे किंवा संशय आहे का?',
          helper: 'जखम कापू नका, विष शोषू नका किंवा आवळपट्टी बांधू नका.',
        },
      ],
    },
    escalation: {
      tiers: {
        RESUSCITATION_IMMEDIATE: 'तातडीचे पुनरुज्जीवन (RESUSCITATION)',
        HYPERACUTE_SPECIALTY: 'अति-तातडीचे विशेषज्ञ केंद्र',
        URGENT_STABILIZATION: 'त्वरित स्थिरीकरण',
        OBSERVE_CONSERVATIVE: 'कमी संशय — निरीक्षण करा',
      },
      call108Now: 'आताच 108 रुग्णवाहिका बोलवा',
      sbarLabel: 'ER डॉक्टर संक्षेप',
      launchCoachCta: 'लाइव्ह कृती कोच उघडा',
      deteriorationTitle: '3-मिनिट स्थिती तपासणी',
      deteriorationPrompt: 'रुग्णाचा श्वास थांबला आहे किंवा शुद्ध हरपली आहे का?',
      deteriorationCta: 'आता 110 BPM CPR सुरू करा',
      deteriorationTimerLabel: 'सक्रिय संकट टाइमर',
      monitorTitle: 'कोणतीही गंभीर धोक्याची लक्षणे नाहीत',
      monitorBody:
        'रुग्णाजवळ रहा. नवीन छातीत दुखणे, अशक्तपणा, बोलणे अडखळणे किंवा बेशुद्धपणा दिसल्यास लगेच 108 वर कॉल करा.',
      recheckCta: 'लक्षणे पुन्हा तपासा',
      preferPmjayToggle: 'सरकारी / PM-JAY प्राधान्य',
      transferTrapBadge: 'ट्रान्सफर धोका',
      pmjayBadge: 'PM-JAY',
      govtFreeBadge: 'सरकारी मोफत ER',
      capabilities: {
        stroke_center: 'स्ट्रोक CT',
        thrombectomy_24x7: '24x7 थ्रॉम्बेक्टॉमी',
        cath_lab_24x7: '24x7 कॅथ लॅब',
        respiratory_icu: 'श्वसन ICU',
        trauma_level_1: 'ट्रॉमा लेव्हल-1',
        stabilization_basic: 'तातडी स्थिरीकरण',
      },
    },
    coach: {
      ageSwitchHint: 'योग्य खोलीसाठी वय निवडा:',
      soundOn: 'आवाज चालू',
      soundOff: 'आवाज बंद',
      pauseBeat: 'बीट थांबवा',
      resumeBeat: '110 BPM सुरू करा',
      beatsLabel: 'दाब मोजणी',
      elapsedLabel: 'वेळ',
      cyclePromptAdult: '5–6 सेमी खोल दाबा आणि छाती पूर्ण वर येऊ द्या.',
      cyclePromptInfant: 'फक्त 2 बोटांनी हलके (~4 सेमी) दाबा.',
      tqTitle: 'टूर्निकेट लावण्याचा टाइमर',
      tqRecordCta: 'टूर्निकेट वेळ आत्ता नोंदवा',
      tqRecordedAt: 'टूर्निकेट लावलेली वेळ',
      findCapableErsCta: 'जवळची सक्षम रुग्णालये पहा',
      backToTriage: 'तातडीचा आराखडा पहा',
      modes: {
        cpr_adult: {
          title: 'प्रौढ / मूल CPR कोच',
          badge: '110 BPM मेट्रोनोम',
          targetRateLabel: '100–120 दाब / मिनिट (110 BPM)',
          depthGuide: 'छातीच्या मध्यभागी तळहात ठेवा. प्रत्येक बीटवर 5–6 सेमी दाबा.',
          steps: [
            '108 कॉल स्पीकरवर ठेवा आणि जागा सुरक्षित करा.',
            'छातीच्या मधोमध तळहात ठेवून दुसऱ्या हाताने लॉक करा.',
            'कोपर सरळ ठेवून प्रत्येक बीटवर जोरदार दाबा.',
            'प्रत्येक दाबानंतर छाती पूर्ण वर येऊ द्या.',
          ],
          stopWarning:
            '108 येईपर्यंत किंवा स्पष्ट श्वास सुरू होईपर्यंत छाती दाबणे थांबवू नका.',
        },
        cpr_infant: {
          title: 'बाळ (< 1 वर्ष) CPR कोच',
          badge: 'बाळ 110 BPM',
          targetRateLabel: '110 BPM हलके दाब',
          depthGuide: 'निप्पल रेषेखाली फक्त 2 बोटांनी हलके ~4 सेमी (1/3 खोली) दाबा.',
          steps: [
            'बाळाला कडक पृष्ठभागावर सरळ झोपवा.',
            'छातीच्या मधोमध निप्पल रेषेखाली 2 बोटे ठेवा.',
            'प्रत्येक बीटवर ~4 सेमी हलके दाबा.',
            'प्रशिक्षित असल्यास 30 दाबानंतर 2 हलके श्वास द्या.',
          ],
          stopWarning: 'बाळावर प्रौढासारखा पूर्ण जोर किंवा तळहात वापरू नका.',
        },
        choking_adult: {
          title: 'प्रौढ चोकिंग मदत कोच',
          badge: 'श्वसनमार्ग मोकळा करा',
          targetRateLabel: '5 पाठीवर थापा -> 5 पोट दाब',
          depthGuide: 'पुढे वाकवून खांद्यांच्या मधोमध 5 जोरात थापा द्या.',
          steps: [
            'पुढे वाकवून पाठीवर खांद्यांच्या हाडांमध्ये 5 जोरात थापा द्या.',
            'मागून उभे राहून बेंबीच्या वर मूठ ठेवा.',
            'आत आणि वरच्या दिशेने 5 जलद दाब द्या.',
            'अन्न बाहेर पडेपर्यंत किंवा 108 येईपर्यंत 5+5 सुरू ठेवा.',
          ],
          stopWarning: 'तोंडात अंधाधुंद बोट घालू नका — वस्तू अधिक आत जाऊ शकते.',
          becomeUnresponsiveCta: 'बेशुद्ध झाल्यास -> लगेच CPR सुरू करा',
        },
        choking_infant: {
          title: 'बाळ (< 1 वर्ष) चोकिंग कोच',
          badge: 'बाळ सुरक्षित पद्धत',
          targetRateLabel: '5 पाठीवर थापा -> 5 छाती दाब',
          depthGuide:
            'बाळाला हातावर पालथे धरून जबडा सांभाळा, डोके छातीपेक्षा खाली ठेवा.',
          steps: [
            'हातावर जबडा धरून बाळाला पालथे (डोके खाली) ठेवा.',
            'पाठीवर खांद्यांच्या मधोमध 5 थापा द्या.',
            'मान सांभाळत बाळाला उताणे करा.',
            'निप्पल रेषेखाली 2 बोटांनी 5 छाती दाब द्या.',
          ],
          stopWarning:
            'थांबा — 1 वर्षाखालील बाळाच्या पोटावर कधीही दाब (हायम्लिच) देऊ नका!',
          becomeUnresponsiveCta: 'बाळ बेशुद्ध झाल्यास -> बाळ CPR सुरू करा',
        },
        bleeding_tourniquet: {
          title: 'तीव्र रक्तस्त्राव व टूर्निकेट कोच',
          badge: 'रक्तस्त्राव नियंत्रण',
          targetRateLabel: 'सतत थेट दाब',
          depthGuide: 'स्वच्छ कापडाने जखमेवर दोन्ही हातांनी घट्ट दाब धरून ठेवा.',
          steps: [
            'स्वच्छ कापडाने जखमेवर थेट जोरदार दाब ठेवा.',
            'कापड भिजल्यास वर नवीन कापड ठेवा — खालचे कापू नका.',
            'हातापायाचे रक्त न थांबल्यास जखमेवर 5–8 सेमी वर टूर्निकेट बांधा.',
            'रक्त थांबेपर्यंत घट्ट करा आणि खाली अचूक वेळ नोंदवा.',
          ],
          stopWarning: 'भिजलेले कापड काढू नका व रक्त थांबल्यावर टूर्निकेट सैल करू नका.',
        },
      },
    },
    symptomAssistant: {
      title: 'लक्षण सहाय्यक',
      subtitle: 'जे दिसते ते लिहा — 100% ऑफलाइन सुरक्षित विश्लेषण',
      close: 'बंद करा',
      inputLabel: 'लक्षणे लिहा',
      inputPlaceholder: 'उदा. छातीत दुखणे, तोंड वाकडे, घसा अडकणे, खूप रक्त',
      analyzeCta: 'तपासा',
      quickExamplesLabel: 'झटपट उदाहरणे',
      quickExamples: [
        'छातीत दुखणे आणि थंड घाम',
        'तोंड वाकडे, बोलता येत नाही',
        'घसा अडकला, खोकता येत नाही',
        'पायातून खूप रक्त वाहत आहे',
      ],
      sourceOffline: 'ऑफलाइन डिटरमिनिस्टिक इंजिन',
      sourceAiFused: 'ऑफलाइन + सर्व्हर AI मदत',
      overlapPrefix: 'संभाव्य जुळणी:',
      clarifierHeading: 'अचूक मदतीसाठी 1 प्रश्न निवडा',
      fallbackBanner:
        'लक्षणे अस्पष्ट आहेत — सुरक्षित खबरदारी लागू. शंका असल्यास 108 कॉल करा.',
      coachUrgentHeading: 'तातडीची कृती आवश्यक',
      launchCoachNowCta: 'आत्ताच लाइव्ह कोच उघडा',
      startProtocolCta: 'तपासणी सुरू करा',
      resetCta: 'साफ करा',
    },
  },
};

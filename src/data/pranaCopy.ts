import type { EmergencyCategory } from '../types/emergency';
import type { Language } from '../types/stroke';

export interface CategoryTileCopy {
  title: string;
  subtitle: string;
  badge: string;
}

export interface PranaCopySchema {
  brandTitle: string;
  brandSubtitle: string;
  topChrome: {
    offlineReady: string;
    offlineFallback: string;
    trainingMode: string;
    settingsLabel: string;
    verifiedBadge: string;
  };
  dock: {
    passport: string;
    ers: string;
    call108: string;
    navLabel: string;
  };
  home: {
    symptomPlaceholder: string;
    symptomLabel: string;
    quickChips: readonly string[];
    holdTitle: string;
    holdIdleSub: string;
    holdActiveLabel: string;
    holdPrompt: string;
    holdCancelHint: string;
    cprBypassCta: string;
    gridHeading: string;
    dispatchedBanner: string;
    retractCta: string;
    retractCountdown: string;
    categories: Record<EmergencyCategory, CategoryTileCopy>;
    demoDispatchedNote: string;
    otpPromptNote: string;
    verifyNowCta: string;
  };
  settings: {
    title: string;
    close: string;
    appearance: string;
    lightTheme: string;
    darkTheme: string;
    language: string;
    safetySection: string;
    haptics: string;
    reduceMotion: string;
    voiceCoachDefault: string;
    trainingDemo: string;
    trainingDemoHint: string;
    accountSection: string;
    otpVerifiedStatus: string;
    otpUnverifiedStatus: string;
    otpOpenCta: string;
    otpSignOutCta: string;
    medicalIdSection: string;
    medicalIdSavedBadge: string;
    openWalletCardCta: string;
    legalSection: string;
    privacyLink: string;
    rightsLink: string;
    erDeskLink: string;
  };
  medicalId: {
    fullNameLabel: string;
    fullNamePlaceholder: string;
    ageLabel: string;
    bloodGroupLabel: string;
    thinnersLabel: string;
    allergiesLabel: string;
    allergiesPlaceholder: string;
    conditionsLabel: string;
    conditionsPlaceholder: string;
    abhaLabel: string;
    abhaPlaceholder: string;
    iceNameLabel: string;
    iceNamePlaceholder: string;
    icePhoneLabel: string;
    saveCta: string;
    savedFeedback: string;
  };
  walletCard: {
    title: string;
    subtitle: string;
    printCta: string;
    closeCta: string;
    notSet: string;
    qrCaption: string;
  };
  privacy: {
    title: string;
    subtitle: string;
    disclaimerTitle: string;
    disclaimerBody: string;
    onDeviceTitle: string;
    onDeviceBody: string;
    onlineTitle: string;
    onlineBody: string;
    acceptCta: string;
    exportCta: string;
    exportDone: string;
    wipeCta: string;
    wipeConfirm: string;
    wipedDone: string;
  };
  rights: {
    title: string;
    subtitle: string;
    close: string;
    items: readonly { title: string; statute: string; body: string }[];
  };
  otp: {
    title: string;
    subtitle: string;
    noGateNote: string;
    phoneLabel: string;
    phonePlaceholder: string;
    sendOtpCta: string;
    codeLabel: string;
    codePlaceholder: string;
    verifyCta: string;
    changePhoneCta: string;
    demoCodeHint: string;
    invalidPhoneError: string;
    invalidCodeError: string;
    verifiedSuccess: string;
    close: string;
  };
  previewNotice: {
    backToHome: string;
    symptomStubTitle: string;
    symptomStubBody: string;
    comingNextBadge: string;
    startBefastCta: string;
  };
}

export const PRANA_COPY: Record<Language, PranaCopySchema> = {
  en: {
    brandTitle: 'Prana 108',
    brandSubtitle: 'EMERGENCY CARE & DISPATCH',
    topChrome: {
      offlineReady: 'Offline Ready',
      offlineFallback: '108 Offline',
      trainingMode: 'Training Demo',
      settingsLabel: 'Settings and Medical ID',
      verifiedBadge: 'Verified',
    },
    dock: {
      passport: 'Passport',
      ers: 'ERs',
      call108: 'Call 108',
      navLabel: 'Emergency quick dock',
    },
    home: {
      symptomPlaceholder: 'Describe symptoms or what you see',
      symptomLabel: 'Describe emergency symptoms',
      quickChips: ['Chest pain', 'Slurred speech', "Can't breathe", 'Bleeding'],
      holdTitle: 'EMERGENCY',
      holdIdleSub: 'HOLD 3s',
      holdActiveLabel: 'KEEP HOLDING',
      holdPrompt: 'Press & hold 3s for 108 + ER Pre-Alert',
      holdCancelHint: 'Release early to cancel safely',
      cprBypassCta: 'Not breathing? Start CPR now',
      gridHeading: 'Select Emergency Type',
      dispatchedBanner: 'Emergency Pre-Alert Active',
      retractCta: 'Accidental trigger — Cancel alert',
      retractCountdown: 'Cancel window ({sec}s)',
      categories: {
        neuro: {
          title: 'Face / Speech / Balance',
          subtitle: 'Stroke (BE-FAST)',
          badge: 'Neuro',
        },
        cardiac: {
          title: 'Chest Pain / Collapse',
          subtitle: 'Cardiac Emergency',
          badge: 'Cardiac',
        },
        airway: {
          title: "Can't Breathe / Choking",
          subtitle: 'Airway & Breathing',
          badge: 'Airway',
        },
        trauma: {
          title: 'Heavy Bleeding / Injury',
          subtitle: 'Trauma & Accident',
          badge: 'Trauma',
        },
      },
      demoDispatchedNote:
        'Training Demo active — no live ER alert or external call was placed.',
      otpPromptNote:
        'Calling 108 directly works anytime. Verify phone via OTP once to unlock automated ER Desk Pre-Alerts.',
      verifyNowCta: 'Verify OTP',
    },
    settings: {
      title: 'Settings & Medical ID',
      close: 'Done',
      appearance: 'Appearance',
      lightTheme: 'Daylight',
      darkTheme: 'Graphite',
      language: 'Language',
      safetySection: 'Crisis Ergonomics',
      haptics: 'Tactile haptics',
      reduceMotion: 'Reduce motion',
      voiceCoachDefault: 'Hands-free voice coach',
      trainingDemo: 'Safe Training Demo mode',
      trainingDemoHint:
        'Practice Hold-3s & ER alerts without sending live alarms',
      accountSection: 'Caller Verification (Pre-Alert & Hospital Edits)',
      otpVerifiedStatus: 'Verified caller',
      otpUnverifiedStatus: 'Not verified (108 stays open)',
      otpOpenCta: 'Verify via OTP',
      otpSignOutCta: 'Remove OTP',
      medicalIdSection: 'Personal Medical ID (Stored Locally)',
      medicalIdSavedBadge: 'Saved on device',
      openWalletCardCta: 'Printable Wallet / Fridge QR Card',
      legalSection: 'Privacy, Law & Hospital Console',
      privacyLink: 'Privacy Policy, Disclaimer & Data Controls',
      rightsLink: 'Know Your Emergency Rights (Indian Law)',
      erDeskLink: 'Hospital Pre-Alert Console (/er-desk preview)',
    },
    medicalId: {
      fullNameLabel: 'Full name (optional)',
      fullNamePlaceholder: 'Patient name',
      ageLabel: 'Age',
      bloodGroupLabel: 'Blood group',
      thinnersLabel: 'On blood thinners?',
      allergiesLabel: 'Allergies',
      allergiesPlaceholder: 'e.g. Penicillin, Sulfa, Peanuts',
      conditionsLabel: 'Chronic conditions',
      conditionsPlaceholder: 'e.g. Diabetes, Hypertension, Asthma',
      abhaLabel: 'ABHA Health ID (optional)',
      abhaPlaceholder: '14-digit ABHA number',
      iceNameLabel: 'Emergency contact name',
      iceNamePlaceholder: 'Family or caregiver name',
      icePhoneLabel: 'Emergency contact phone',
      saveCta: 'Save Medical ID on Device',
      savedFeedback: 'Medical ID updated locally',
    },
    walletCard: {
      title: 'Emergency Wallet & Fridge Card',
      subtitle: 'Keep printed in your wallet or on the refrigerator',
      printCta: 'Print / Save PDF',
      closeCta: 'Close',
      notSet: 'Not provided',
      qrCaption: 'Scan for emergency medical summary',
    },
    privacy: {
      title: 'Privacy, Safety & Medical Notice',
      subtitle: 'DPDP Act 2023 transparent data controls',
      disclaimerTitle: 'Emergency Coordination Aid — Not a Diagnosis',
      disclaimerBody:
        'Prana 108 provides pre-hospital emergency guidance and hospital discovery. Always follow 108 ambulance dispatchers and licensed ER doctors.',
      onDeviceTitle: 'Stays Strictly on Your Device',
      onDeviceBody:
        'Your Medical ID, symptom triage steps, and QR Passport are stored only in browser storage on this device unless you tap Share or trigger a Pre-Alert.',
      onlineTitle: 'Sent Online Only When You Act',
      onlineBody:
        'Phone OTP verification, automated ER Pre-Alerts (auto-purged after 30 days with hashed phone ID), optional AI symptom parsing, and hospital edits use encrypted Supabase servers in Mumbai (ap-south-1).',
      acceptCta: 'I Understand',
      exportCta: 'Export Local Data',
      exportDone: 'Exported JSON',
      wipeCta: 'Wipe Device Data',
      wipeConfirm: 'Confirm Wipe All Local Data',
      wipedDone: 'Local profile & history wiped',
    },
    rights: {
      title: 'Indian Emergency Law & Rights',
      subtitle: 'Legal protections for callers, helpers, and patients',
      close: 'Close',
      items: [
        {
          title: 'Good Samaritan Protection',
          statute: 'Motor Vehicles Amendment Act, Sec. 134A',
          body: 'Any bystander who assists a trauma or accident victim in good faith is protected from civil or criminal liability, cannot be detained by police, and cannot be forced to pay hospital deposits.',
        },
        {
          title: 'Right to Emergency Stabilization',
          statute:
            'Pt. Parmanand Katara v. Union of India & Clinical Establishments Act',
          body: 'Every public and private hospital has a legal duty to provide immediate life-saving emergency stabilization without waiting for police clearance or upfront payment.',
        },
        {
          title: 'Personal Health Data Rights',
          statute: 'Digital Personal Data Protection (DPDP) Act, 2023',
          body: 'You control your emergency data: view what stays local, export your profile anytime, wipe local storage in one tap, and rely on 30-day automatic purge for pre-alert logs.',
        },
      ],
    },
    otp: {
      title: 'Quick Caller Verification',
      subtitle: 'Prevents false/prank ER alarms while keeping 108 open for all',
      noGateNote:
        'Calling 108, CPR coaching, and hospital search NEVER require OTP login.',
      phoneLabel: '10-digit Indian mobile number',
      phonePlaceholder: '98XXXXXXXX',
      sendOtpCta: 'Send 6-digit OTP',
      codeLabel: 'Enter 6-digit OTP',
      codePlaceholder: '6-digit code',
      verifyCta: 'Verify & Enable ER Pre-Alerts',
      changePhoneCta: 'Change number',
      demoCodeHint: 'Offline / Sandbox preview code: 108108',
      invalidPhoneError: 'Enter a valid 10-digit Indian mobile number.',
      invalidCodeError:
        'Enter the 6-digit verification code (preview: 108108).',
      verifiedSuccess: 'Phone verified for automated ER Pre-Alerts',
      close: 'Close',
    },
    previewNotice: {
      backToHome: 'Home',
      symptomStubTitle: 'Symptom Assistant Preview',
      symptomStubBody:
        'Full fuzzy offline + Gemini symptom triage (`CMP-SFL`) arrives in Chunk 3. You can still call 108 immediately or launch the BE-FAST stroke check below.',
      comingNextBadge: 'Chunk 3 Protocol',
      startBefastCta: 'Run Stroke (BE-FAST) Check',
    },
  },
  hi: {
    brandTitle: 'Prana 108',
    brandSubtitle: 'आपातकालीन देखभाल और डिस्पैच',
    topChrome: {
      offlineReady: 'ऑफ़लाइन तैयार',
      offlineFallback: '108 ऑफ़लाइन',
      trainingMode: 'प्रशिक्षण डेमो',
      settingsLabel: 'सेटिंग्स और मेडिकल आईडी',
      verifiedBadge: 'सत्यापित',
    },
    dock: {
      passport: 'पासपोर्ट',
      ers: 'अस्पताल',
      call108: '108 कॉल',
      navLabel: 'आपातकालीन त्वरित बार',
    },
    home: {
      symptomPlaceholder: 'लक्षण या जो दिख रहा है लिखें...',
      symptomLabel: 'आपातकालीन लक्षण लिखें',
      quickChips: ['सीने में दर्द', 'बोलने में दिक्कत', 'सांस रुकना', 'तेज़ खून बहना'],
      holdTitle: 'आपातकाल',
      holdIdleSub: '3 सेकंड दबाएं',
      holdActiveLabel: 'दबाए रखें',
      holdPrompt: '108 और अस्पताल प्री-अलर्ट के लिए 3 सेकंड दबाएं',
      holdCancelHint: 'रद्द करने के लिए जल्दी छोड़ें',
      cprBypassCta: 'बेहोश / सांस नहीं चल रही? CPR शुरू करें',
      gridHeading: 'आपातकाल का प्रकार चुनें',
      dispatchedBanner: 'आपातकालीन प्री-अलर्ट सक्रिय',
      retractCta: 'गलती से दबा — अलर्ट रद्द करें',
      retractCountdown: 'रद्द करने का समय ({sec}s)',
      categories: {
        neuro: {
          title: 'चेहरा / आवाज़ / संतुलन',
          subtitle: 'स्ट्रोक (BE-FAST)',
          badge: 'न्यूरो',
        },
        cardiac: {
          title: 'सीने में दर्द / बेहोशी',
          subtitle: 'हृदय आपातकाल',
          badge: 'कार्डियक',
        },
        airway: {
          title: 'सांस रुकना / गला घुटना',
          subtitle: 'श्वसन आपातकाल',
          badge: 'वायुमार्ग',
        },
        trauma: {
          title: 'तेज़ खून / गंभीर चोट',
          subtitle: 'ट्रॉमा और दुर्घटना',
          badge: 'ट्रॉमा',
        },
      },
      demoDispatchedNote:
        'प्रशिक्षण डेमो चालू है — कोई वास्तविक अस्पताल अलर्ट या कॉल नहीं भेजी गई।',
      otpPromptNote:
        '108 कॉल हमेशा खुला है। स्वचालित अस्पताल प्री-अलर्ट के लिए एक बार OTP से फ़ोन सत्यापित करें।',
      verifyNowCta: 'OTP सत्यापन',
    },
    settings: {
      title: 'सेटिंग्स और मेडिकल आईडी',
      close: 'पूर्ण',
      appearance: 'थीम',
      lightTheme: 'लाइट',
      darkTheme: 'ग्रेफाइट',
      language: 'भाषा',
      safetySection: 'सहायता विकल्प',
      haptics: 'स्पर्श कंपन (हप्टिक्स)',
      reduceMotion: 'कम एनीमेशन',
      voiceCoachDefault: 'वॉइस गाइड अपने-आप चालू',
      trainingDemo: 'सुरक्षित प्रशिक्षण डेमो मोड',
      trainingDemoHint: 'बिना असली अलर्ट भेजे 3-सेकंड होल्ड का अभ्यास करें',
      accountSection: 'कॉलर सत्यापन (प्री-अलर्ट व अस्पताल जोड़ने हेतु)',
      otpVerifiedStatus: 'सत्यापित कॉलर',
      otpUnverifiedStatus: 'असत्यापित (108 हमेशा खुला)',
      otpOpenCta: 'OTP सत्यापन करें',
      otpSignOutCta: 'OTP हटाएं',
      medicalIdSection: 'व्यक्तिगत मेडिकल आईडी (फ़ोन पर सुरक्षित)',
      medicalIdSavedBadge: 'फ़ोन पर सहेजा गया',
      openWalletCardCta: 'प्रिंट करने योग्य वॉलेट / फ्रिज QR कार्ड',
      legalSection: 'गोपनीयता, कानून और अस्पताल डेस्क',
      privacyLink: 'गोपनीयता नीति, अस्वीकरण और डेटा नियंत्रण',
      rightsLink: 'भारतीय आपातकालीन कानून और अधिकार',
      erDeskLink: 'अस्पताल प्री-अलर्ट कंसोल (/er-desk प्रीव्यू)',
    },
    medicalId: {
      fullNameLabel: 'पूरा नाम (वैकल्पिक)',
      fullNamePlaceholder: 'मरीज़ का नाम',
      ageLabel: 'उम्र',
      bloodGroupLabel: 'ब्लड ग्रुप',
      thinnersLabel: 'क्या खून पतला करने की दवा लेते हैं?',
      allergiesLabel: 'एलर्जी',
      allergiesPlaceholder: 'जैसे पेनिसिलिन, सल्फा',
      conditionsLabel: 'पुरानी बीमारियां',
      conditionsPlaceholder: 'जैसे शुगर, बीपी, अस्थमा',
      abhaLabel: 'ABHA हेल्थ आईडी (वैकल्पिक)',
      abhaPlaceholder: '14-अंकीय ABHA नंबर',
      iceNameLabel: 'आपातकालीन संपर्क नाम',
      iceNamePlaceholder: 'परिवार के सदस्य का नाम',
      icePhoneLabel: 'आपातकालीन संपर्क फ़ोन',
      saveCta: 'मेडिकल आईडी फ़ोन में सहेजें',
      savedFeedback: 'मेडिकल आईडी सहेजी गई',
    },
    walletCard: {
      title: 'वॉलेट और फ्रिज मेडिकल कार्ड',
      subtitle: 'प्रिंट करके पर्स में या फ्रिज पर रखें',
      printCta: 'प्रिंट / PDF सहेजें',
      closeCta: 'बंद करें',
      notSet: 'उपलब्ध नहीं',
      qrCaption: 'आपातकालीन जानकारी के लिए स्कैन करें',
    },
    privacy: {
      title: 'गोपनीयता, सुरक्षा और चिकित्सा सूचना',
      subtitle: 'DPDP अधिनियम 2023 डेटा नियंत्रण',
      disclaimerTitle: 'आपातकालीन मार्गदर्शन सहायता — निदान नहीं',
      disclaimerBody:
        'Prana 108 अस्पताल खोजने और प्राथमिक सहायता मार्गदर्शन के लिए है। हमेशा 108 और डॉक्टरों के निर्देश का पालन करें।',
      onDeviceTitle: 'केवल आपके फ़ोन में रहता है',
      onDeviceBody:
        'आपकी मेडिकल आईडी, लक्षण जांच और QR कोड तब तक केवल आपके फ़ोन में रहते हैं जब तक आप शेयर या प्री-अलर्ट न भेजें।',
      onlineTitle: 'केवल आपके चुनने पर ऑनलाइन जाता है',
      onlineBody:
        'OTP सत्यापन, अस्पताल प्री-अलर्ट (30 दिन में स्वतः समाप्त), AI लक्षण सहायता और अस्पताल सुधार मुंबई (ap-south-1) सर्वर पर सुरक्षित रहते हैं।',
      acceptCta: 'मैं समझ गया/गई',
      exportCta: 'डेटा डाउनलोड करें',
      exportDone: 'JSON सहेजा गया',
      wipeCta: 'फ़ोन डेटा मिटाएं',
      wipeConfirm: 'पक्का? सारा स्थानीय डेटा मिटाएं',
      wipedDone: 'स्थानीय डेटा मिटा दिया गया',
    },
    rights: {
      title: 'भारतीय आपातकालीन कानून और अधिकार',
      subtitle: 'मददगारों और मरीज़ों के कानूनी अधिकार',
      close: 'बंद करें',
      items: [
        {
          title: 'गुड समैरिटन (नेक मददगार) सुरक्षा',
          statute: 'मोटर वाहन संशोधन अधिनियम, धारा 134A',
          body: 'दुर्घटना पीड़ित की मदद करने वाले किसी भी व्यक्ति को पुलिस पूछताछ, सिविल/आपराधिक देनदारी या अस्पताल बिल भरने के लिए मजबूर नहीं किया जा सकता।',
        },
        {
          title: 'तुरंत आपातकालीन उपचार का अधिकार',
          statute: 'पं. परमानंद कटारा मामला व क्लिनिकल एस्टैब्लिशमेंट एक्ट',
          body: 'हर सरकारी और निजी अस्पताल का कानूनी कर्तव्य है कि वह पैसे या पुलिस कार्रवाई का इंतज़ार किए बिना तुरंत जीवन-रक्षक प्राथमिक उपचार दे।',
        },
        {
          title: 'व्यक्तिगत स्वास्थ्य डेटा अधिकार',
          statute: 'डिजिटल पर्सनल डेटा प्रोटेक्शन (DPDP) एक्ट, 2023',
          body: 'आप अपना स्थानीय डेटा कभी भी देख सकते हैं, एक्सपोर्ट कर सकते हैं या एक टैप में मिटा सकते हैं।',
        },
      ],
    },
    otp: {
      title: 'त्वरित कॉलर सत्यापन',
      subtitle: 'गलत अलर्ट रोकने के लिए (108 कॉल हमेशा बिना लॉगिन खुला है)',
      noGateNote:
        '108 कॉल, CPR गाइड और अस्पताल खोजने के लिए OTP की कोई आवश्यकता नहीं है।',
      phoneLabel: '10-अंकीय भारतीय मोबाइल नंबर',
      phonePlaceholder: '98XXXXXXXX',
      sendOtpCta: '6-अंकीय OTP भेजें',
      codeLabel: '6-अंकीय OTP लिखें',
      codePlaceholder: '6-अंकीय कोड',
      verifyCta: 'सत्यापित करें और प्री-अलर्ट चालू करें',
      changePhoneCta: 'नंबर बदलें',
      demoCodeHint: 'प्रीव्यू / ऑफ़लाइन टेस्ट कोड: 108108',
      invalidPhoneError: 'सही 10-अंकीय मोबाइल नंबर दर्ज करें।',
      invalidCodeError: '6-अंकीय कोड दर्ज करें (प्रीव्यू: 108108)।',
      verifiedSuccess: 'फ़ोन सत्यापित — अस्पताल प्री-अलर्ट सक्रिय',
      close: 'बंद करें',
    },
    previewNotice: {
      backToHome: 'होम',
      symptomStubTitle: 'लक्षण सहायक प्रीव्यू',
      symptomStubBody:
        'पूर्ण ऑफ़लाइन + Gemini लक्षण विश्लेषण (CMP-SFL) अगले चरण (Chunk 3) में जुड़ेगा। आप अभी 108 कॉल कर सकते हैं या BE-FAST जांच शुरू कर सकते हैं।',
      comingNextBadge: 'Chunk 3 प्रोटोकॉल',
      startBefastCta: 'स्ट्रोक (BE-FAST) जांच शुरू करें',
    },
  },
  mr: {
    brandTitle: 'Prana 108',
    brandSubtitle: 'तातडीची वैद्यकीय मदत व डिस्पॅच',
    topChrome: {
      offlineReady: 'ऑफलाइन तयार',
      offlineFallback: '108 ऑफलाइन',
      trainingMode: 'सराव डेमो',
      settingsLabel: 'सेटिंग्ज आणि मेडिकल आयडी',
      verifiedBadge: 'सत्यापित',
    },
    dock: {
      passport: 'पासपोर्ट',
      ers: 'रुग्णालये',
      call108: '108 कॉल',
      navLabel: 'तातडीची मदत बार',
    },
    home: {
      symptomPlaceholder: 'लक्षणे किंवा काय दिसत आहे ते लिहा...',
      symptomLabel: 'तातडीची लक्षणे लिहा',
      quickChips: ['छातीत दुखणे', 'बोलण्यात अडचण', 'श्वास बंद', 'तीव्र रक्तस्त्राव'],
      holdTitle: 'आणीबाणी',
      holdIdleSub: '3 सेकंद दाबा',
      holdActiveLabel: 'दाबून ठेवा',
      holdPrompt: '108 आणि रुग्णालय प्री-अलर्टसाठी 3 सेकंद दाबून ठेवा',
      holdCancelHint: 'रद्द करण्यासाठी आधी सोडा',
      cprBypassCta: 'बेशुद्ध / श्वास नाही? CPR सुरू करा',
      gridHeading: 'आणीबाणीचा प्रकार निवडा',
      dispatchedBanner: 'तातडीचा प्री-अलर्ट सक्रिय',
      retractCta: 'चुकून दाबले गेले — अलर्ट रद्द करा',
      retractCountdown: 'रद्द करण्याची वेळ ({sec}s)',
      categories: {
        neuro: {
          title: 'चेहरा / बोलणे / तोल',
          subtitle: 'स्ट्रोक (BE-FAST)',
          badge: 'न्यूरो',
        },
        cardiac: {
          title: 'छातीत दुखणे / कोसळणे',
          subtitle: 'हृदय आणीबाणी',
          badge: 'कार्डियाक',
        },
        airway: {
          title: 'श्वास घेण्यास त्रास / गुदमरणे',
          subtitle: 'श्वसन आणीबाणी',
          badge: 'श्वसनमार्ग',
        },
        trauma: {
          title: 'तीव्र रक्तस्त्राव / दुखापत',
          subtitle: 'ट्रॉमा आणि अपघात',
          badge: 'ट्रॉमा',
        },
      },
      demoDispatchedNote:
        'सराव डेमो सुरू आहे — कोणताही खरा अलर्ट किंवा कॉल पाठवला गेला नाही.',
      otpPromptNote:
        '108 कॉल नेहमी खुला आहे. स्वयंचलित रुग्णालय प्री-अलर्टसाठी एकदा OTP ने फोन पडताळा.',
      verifyNowCta: 'OTP पडताळणी',
    },
    settings: {
      title: 'सेटिंग्ज आणि मेडिकल आयडी',
      close: 'पूर्ण',
      appearance: 'थीम',
      lightTheme: 'डेलाइट',
      darkTheme: 'ग्रॅफाइट',
      language: 'भाषा',
      safetySection: 'तातडीची सुलभता',
      haptics: 'स्पर्श कंपन (हॅप्टिक्स)',
      reduceMotion: 'कमी अ‍ॅनिमेशन',
      voiceCoachDefault: 'आवाज मार्गदर्शन सुरू',
      trainingDemo: 'सुरक्षित सराव डेमो मोड',
      trainingDemoHint: 'खरा अलर्ट न पाठवता 3-सेकंद होल्डचा सराव करा',
      accountSection: 'कॉलर पडताळणी (प्री-अलर्ट व रुग्णालय माहितीसाठी)',
      otpVerifiedStatus: 'पडताळलेला कॉलर',
      otpUnverifiedStatus: 'असत्यापित (108 नेहमी खुले)',
      otpOpenCta: 'OTP पडताळणी करा',
      otpSignOutCta: 'OTP काढा',
      medicalIdSection: 'वैयक्तिक मेडिकल आयडी (फोनवर सुरक्षित)',
      medicalIdSavedBadge: 'फोनवर जतन केले',
      openWalletCardCta: 'प्रिंट करण्यायोग्य वॉलेट / फ्रिज QR कार्ड',
      legalSection: 'गोपनीयता, कायदा आणि रुग्णालय कन्सोल',
      privacyLink: 'गोपनीयता धोरण, सूचना आणि डेटा नियंत्रण',
      rightsLink: 'भारतीय आणीबाणी कायदे आणि हक्क',
      erDeskLink: 'रुग्णालय प्री-अलर्ट कन्सोल (/er-desk प्रीव्यू)',
    },
    medicalId: {
      fullNameLabel: 'पूर्ण नाव (ऐच्छिक)',
      fullNamePlaceholder: 'रुग्णाचे नाव',
      ageLabel: 'वय',
      bloodGroupLabel: 'रक्तगट',
      thinnersLabel: 'रक्त पातळ करण्याची औषधे सुरू आहेत का?',
      allergiesLabel: 'अ‍ॅलर्जी',
      allergiesPlaceholder: 'उदा. पेनिसिलिन, सल्फा',
      conditionsLabel: 'जुने आजार',
      conditionsPlaceholder: 'उदा. मधुमेह, रक्तदाब, दमा',
      abhaLabel: 'ABHA हेल्थ आयडी (ऐच्छिक)',
      abhaPlaceholder: '14-अंकी ABHA क्रमांक',
      iceNameLabel: 'तातडीच्या संपर्काचे नाव',
      iceNamePlaceholder: 'कुटुंबातील व्यक्तीचे नाव',
      icePhoneLabel: 'तातडीच्या संपर्काचा फोन',
      saveCta: 'मेडिकल आयडी फोनवर जतन करा',
      savedFeedback: 'मेडिकल आयडी जतन केली',
    },
    walletCard: {
      title: 'वॉलेट आणि फ्रिज मेडिकल कार्ड',
      subtitle: 'प्रिंट करून पर्समध्ये किंवा फ्रिजवर ठेवा',
      printCta: 'प्रिंट / PDF जतन करा',
      closeCta: 'बंद करा',
      notSet: 'माहिती नाही',
      qrCaption: 'तातडीच्या वैद्यकीय माहितीसाठी स्कॅन करा',
    },
    privacy: {
      title: 'गोपनीयता, सुरक्षा आणि वैद्यकीय सूचना',
      subtitle: 'DPDP कायदा 2023 डेटा नियंत्रण',
      disclaimerTitle: 'तातडीचे समन्वय साधन — वैद्यकीय निदान नाही',
      disclaimerBody:
        'Prana 108 प्राथमिक मदत व जवळचे रुग्णालय शोधण्यासाठी आहे. नेहमी 108 आणि डॉक्टरांच्या सल्ल्याचे पालन करा.',
      onDeviceTitle: 'फक्त तुमच्या फोनवर राहते',
      onDeviceBody:
        'तुमची मेडिकल आयडी, लक्षण तपासणी आणि QR कोड तुम्ही शेअर किंवा प्री-अलर्ट करेपर्यंत फक्त तुमच्या फोनवर राहतात.',
      onlineTitle: 'तुम्ही पाठवल्यावरच ऑनलाइन जाते',
      onlineBody:
        'OTP पडताळणी, रुग्णालय प्री-अलर्ट (30 दिवसांत आपोआप हटवले जातात), AI लक्षण विश्लेषण आणि रुग्णालय सुधारणा मुंबई (ap-south-1) सर्व्हरवर सुरक्षित असतात.',
      acceptCta: 'मला समजले',
      exportCta: 'डेटा डाउनलोड करा',
      exportDone: 'JSON जतन केले',
      wipeCta: 'फोनवरील डेटा पुसा',
      wipeConfirm: 'खात्री आहे? सर्व स्थानिक डेटा पुसा',
      wipedDone: 'स्थानिक डेटा पुसला गेला',
    },
    rights: {
      title: 'भारतीय आणीबाणी कायदे आणि हक्क',
      subtitle: 'मदतनीस आणि रुग्णांचे कायदेशीर संरक्षण',
      close: 'बंद करा',
      items: [
        {
          title: 'गुड समॅरिटन (मदतनीस) संरक्षण',
          statute: 'मोटार वाहन सुधारणा कायदा, कलम 134A',
          body: 'अपघातग्रस्तांना मदत करणाऱ्या कोणत्याही व्यक्तीवर दिवाणी किंवा फौजदारी कारवाई करता येत नाही, पोलीस चौकशीसाठी अडवता येत नाही किंवा रुग्णालयाचे बिल मागता येत नाही.',
        },
        {
          title: 'तातडीच्या उपचारांचा हक्क',
          statute: 'पं. परमानंद कटारा खटला व क्लिनिकल एस्टॅब्लिशमेंट कायदा',
          body: 'प्रत्येक सरकारी व खाजगी रुग्णालयाने पोलीस रिपोर्ट किंवा आगाऊ पैशांची वाट न पाहता जीव वाचवणारे प्राथमिक उपचार देणे कायद्याने बंधनकारक आहे.',
        },
        {
          title: 'आरोग्य डेटा अधिकार',
          statute: 'डिजिटल पर्सनल डेटा प्रोटेक्शन (DPDP) कायदा, 2023',
          body: 'तुम्ही तुमचा स्थानिक डेटा कधीही पाहू शकता, डाउनलोड करू शकता किंवा एका टॅपमध्ये पुसून टाकू शकता.',
        },
      ],
    },
    otp: {
      title: 'जलद कॉलर पडताळणी',
      subtitle: 'खोटे अलर्ट रोखण्यासाठी (108 कॉल नेहमी लॉगिनशिवाय खुले आहे)',
      noGateNote: '108 कॉल, CPR मदत आणि रुग्णालय शोधण्यासाठी OTP ची गरज नाही.',
      phoneLabel: '10-अंकी भारतीय मोबाईल नंबर',
      phonePlaceholder: '98XXXXXXXX',
      sendOtpCta: '6-अंकी OTP पाठवा',
      codeLabel: '6-अंकी OTP लिहा',
      codePlaceholder: '6-अंकी कोड',
      verifyCta: 'पडताळणी करा आणि प्री-अलर्ट सुरू करा',
      changePhoneCta: 'नंबर बदला',
      demoCodeHint: 'प्रीव्यू / ऑफलाइन चाचणी कोड: 108108',
      invalidPhoneError: 'योग्य 10-अंकी मोबाईल नंबर टाका.',
      invalidCodeError: '6-अंकी कोड टाका (प्रीव्यू: 108108).',
      verifiedSuccess: 'फोन पडताळला — रुग्णालय प्री-अलर्ट सुरू',
      close: 'बंद करा',
    },
    previewNotice: {
      backToHome: 'होम',
      symptomStubTitle: 'लक्षण सहाय्यक प्रीव्यू',
      symptomStubBody:
        'संपूर्ण ऑफलाइन + Gemini लक्षण विश्लेषण (CMP-SFL) पुढील टप्प्यात (Chunk 3) जोडले जाईल. तुम्ही लगेच 108 कॉल करू शकता किंवा BE-FAST तपासणी सुरू करू शकता.',
      comingNextBadge: 'Chunk 3 प्रोटोकॉल',
      startBefastCta: 'स्ट्रोक (BE-FAST) तपासणी सुरू करा',
    },
  },
};

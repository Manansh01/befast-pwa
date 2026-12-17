import type { Language } from '../types/stroke';

export interface M4UiCopy {
  hospitalHub: {
    addHospitalCta: string;
    addTitle: string;
    addSubtitle: string;
    otpGateTitle: string;
    otpGateBody: string;
    verifyOtpCta: string;
    nameLabel: string;
    namePlaceholder: string;
    areaLabel: string;
    areaPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    tierLabel: string;
    tierTertiary: string;
    tierDistrict: string;
    tierBasic: string;
    govtLabel: string;
    pmjayLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    submitCta: string;
    cancelCta: string;
    submittedLive: string;
    submittedOffline: string;
    verifyButtonLabel: string;
    verifyTitle: string;
    verifyConfirmOpen: string;
    verifyPhoneBad: string;
    verifyClosed: string;
    verifyProposedPhonePlaceholder: string;
    verifyDoneLive: string;
    verifyDoneOffline: string;
    invalidFieldsError: string;
  };
  escalationM4: {
    dispatcherCardTitle: string;
    dispatcherCardSub: string;
    copyScriptCta: string;
    copiedScriptFeedback: string;
    call112Label: string;
    call1033Label: string;
    familyBeaconCta: string;
    familyBeaconSub: string;
    scriptLinePrefix: string;
    scriptTimeLabel: string;
    scriptTargetLabel: string;
    scriptFlagsLabel: string;
  };
  passportM4: {
    flipToDoctorCta: string;
    flipToPatientCta: string;
    doctorBannerTitle: string;
    doctorBannerSub: string;
    abhaLabel: string;
    notLinkedLabel: string;
    bloodGroupLabel: string;
    thinnersLabel: string;
    allergiesLabel: string;
    standaloneTitle: string;
    standaloneSub: string;
  };
  erDesk: {
    title: string;
    subtitle: string;
    adminBadge: string;
    demoPreviewBadge: string;
    backToCitizenCta: string;
    refreshCta: string;
    simulatePreAlertCta: string;
    emptyTitle: string;
    emptyBody: string;
    anomalyBadge: string;
    acknowledgeBayLabel: string;
    acknowledgeCta: string;
    flagFalseCta: string;
    statusAcknowledged: string;
    statusFlaggedFalse: string;
  };
  symptomAi: {
    checkingLabel: string;
    insightHeading: string;
    actionNoteLabel: string;
  };
}

export const M4_COPY: Record<Language, M4UiCopy> = {
  en: {
    hospitalHub: {
      addHospitalCta: '+ Add / Verify Hospital',
      addTitle: 'Add Emergency Hospital',
      addSubtitle:
        'Community entries start as unverified stabilization anchors until verified by ER admins or consensus.',
      otpGateTitle: 'Phone OTP Required to Add or Verify',
      otpGateBody:
        'Calling 108 and viewing all hospitals never require login. Quick +91 OTP protects hospital records from spam.',
      verifyOtpCta: 'Verify +91 OTP',
      nameLabel: 'Hospital / Clinic Name',
      namePlaceholder: 'e.g. District Civil Hospital Emergency',
      areaLabel: 'Area / Locality',
      areaPlaceholder: 'e.g. Civil Lines / Station Road',
      phoneLabel: '24x7 Emergency Phone (or 108)',
      phonePlaceholder: '108 or +91...',
      tierLabel: 'Facility Capability Tier',
      tierTertiary: 'Tertiary / Comprehensive ER',
      tierDistrict: 'District / Secondary Hospital',
      tierBasic: 'CHC / PHC Stabilization Unit',
      govtLabel: 'Government / Public Free ER',
      pmjayLabel: 'Ayushman Bharat (PM-JAY) Empaneled',
      notesLabel: '24x7 Capabilities / Notes',
      notesPlaceholder: 'e.g. 24x7 CT scan, ICU, trauma bay',
      submitCta: 'Submit Hospital',
      cancelCta: 'Close',
      submittedLive: 'Submitted to Prana 108 moderation registry.',
      submittedOffline:
        'Saved offline in queue — will sync automatically online.',
      verifyButtonLabel: 'Verify / Flag ER',
      verifyTitle: 'Verify or Flag ER Status',
      verifyConfirmOpen: 'Confirm ER Open 24x7',
      verifyPhoneBad: 'Report Wrong / Dead Phone',
      verifyClosed: 'Report Temporarily Closed',
      verifyProposedPhonePlaceholder: 'Corrected phone (optional)',
      verifyDoneLive: 'Verification recorded by HV-Trust.',
      verifyDoneOffline: 'Queued offline — syncs when connected.',
      invalidFieldsError: 'Enter hospital name and locality to continue.',
    },
    escalationM4: {
      dispatcherCardTitle: '108 Dispatcher Call Script',
      dispatcherCardSub:
        'Read these exact facts when 108 answers so dispatch sends the right unit.',
      copyScriptCta: 'Copy 108 Script',
      copiedScriptFeedback: '108 script copied to clipboard',
      call112Label: '112 ERSS',
      call1033Label: '1033 Highway',
      familyBeaconCta: 'Send 1-Tap Family Beacon',
      familyBeaconSub:
        'Shares destination hospital, SBAR alert, and emergency status via WhatsApp.',
      scriptLinePrefix: 'EMERGENCY',
      scriptTimeLabel: 'Time / Onset',
      scriptTargetLabel: 'Target ER',
      scriptFlagsLabel: 'Critical Flags',
    },
    passportM4: {
      flipToDoctorCta: 'Flip to Doctor View',
      flipToPatientCta: 'Back to Standard View',
      doctorBannerTitle: 'ER TRIAGE — CLINICIAN VIEW',
      doctorBannerSub:
        'Show this high-contrast summary + ABDM QR code directly to triage staff.',
      abhaLabel: 'ABHA ID',
      notLinkedLabel: 'Not linked',
      bloodGroupLabel: 'Blood Group',
      thinnersLabel: 'Blood Thinners',
      allergiesLabel: 'Allergies',
      standaloneTitle: 'On-Device ABDM Medical ID',
      standaloneSub:
        'Stored strictly on this device. Start a clinical triage check anytime to attach live SBAR flags.',
    },
    erDesk: {
      title: 'Prana 108 — Live ER Triage Desk',
      subtitle:
        'Incoming pre-alerts with HV-Trust anti-swatting verification & bay assignment.',
      adminBadge: 'ER Admin Console',
      demoPreviewBadge: 'Local Outbox / Preview',
      backToCitizenCta: 'Exit ER Desk',
      refreshCta: 'Refresh Queue',
      simulatePreAlertCta: 'Simulate Incoming Alert',
      emptyTitle: 'No Active Pre-Alerts',
      emptyBody:
        'Incoming 3-second Hold or triage pre-alerts appear here for ER acknowledgement.',
      anomalyBadge: 'ANOMALY HOLD — VERIFY CALLER',
      acknowledgeBayLabel: 'Assign Bay',
      acknowledgeCta: 'Acknowledge & Prep Bay',
      flagFalseCta: 'Flag False Alarm',
      statusAcknowledged: 'Acknowledged',
      statusFlaggedFalse: 'Flagged False',
    },
    symptomAi: {
      checkingLabel: 'Syncing Gemini AI...',
      insightHeading: 'Gemini AI Clinical Insight',
      actionNoteLabel: 'Immediate Precaution',
    },
  },
  hi: {
    hospitalHub: {
      addHospitalCta: '+ अस्पताल जोड़ें / सत्यापित करें',
      addTitle: 'आपातकालीन अस्पताल जोड़ें',
      addSubtitle:
        'समुदाय द्वारा जोड़े गए अस्पताल ER एडमिन सत्यापन तक असत्यापित रहते हैं।',
      otpGateTitle: 'अस्पताल जोड़ने या सत्यापित करने के लिए OTP आवश्यक',
      otpGateBody:
        '108 पर कॉल करने या अस्पताल देखने के लिए लॉगिन आवश्यक नहीं है। +91 OTP केवल स्पैम रोकने के लिए है।',
      verifyOtpCta: '+91 OTP सत्यापित करें',
      nameLabel: 'अस्पताल / क्लिनिक का नाम',
      namePlaceholder: 'जैसे: जिला सिविल अस्पताल आपात विभाग',
      areaLabel: 'क्षेत्र / इलाका',
      areaPlaceholder: 'जैसे: सिविल लाइंस / स्टेशन रोड',
      phoneLabel: '24x7 आपातकालीन फोन (या 108)',
      phonePlaceholder: '108 या +91...',
      tierLabel: 'सुविधा स्तर',
      tierTertiary: 'टर्शियरी / समग्र ER',
      tierDistrict: 'जिला / सेकेंडरी अस्पताल',
      tierBasic: 'CHC / PHC स्टेबिलाइजेशन',
      govtLabel: 'सरकारी / निःशुल्क आपात सेवा',
      pmjayLabel: 'आयुष्मान भारत (PM-JAY) सूचीबद्ध',
      notesLabel: '24x7 सुविधाएं / टिप्पणी',
      notesPlaceholder: 'जैसे: 24x7 CT स्कैन, ICU, ट्रॉमा बे',
      submitCta: 'अस्पताल सबमिट करें',
      cancelCta: 'बंद करें',
      submittedLive: 'Prana 108 मॉडरेशन रजिस्ट्री में सबमिट किया गया।',
      submittedOffline: 'ऑफलाइन कतार में सहेजा गया — ऑनलाइन होते ही सिंक होगा।',
      verifyButtonLabel: 'ER सत्यापित / रिपोर्ट करें',
      verifyTitle: 'ER स्थिति सत्यापित या रिपोर्ट करें',
      verifyConfirmOpen: '24x7 खुला होने की पुष्टि करें',
      verifyPhoneBad: 'गलत / बंद फोन रिपोर्ट करें',
      verifyClosed: 'अस्थायी रूप से बंद रिपोर्ट करें',
      verifyProposedPhonePlaceholder: 'सही फोन नंबर (वैकल्पिक)',
      verifyDoneLive: 'HV-Trust द्वारा सत्यापन दर्ज किया गया।',
      verifyDoneOffline: 'ऑफलाइन सहेजा गया — नेटवर्क पर सिंक होगा।',
      invalidFieldsError: 'कृपया अस्पताल का नाम और क्षेत्र दर्ज करें।',
    },
    escalationM4: {
      dispatcherCardTitle: '108 डिस्पैचर कॉल स्क्रिप्ट',
      dispatcherCardSub:
        '108 पर बात करते समय नीचे दी गई जानकारी पढ़ें ताकि सही एम्बुलेंस तुरंत भेजी जाए।',
      copyScriptCta: '108 स्क्रिप्ट कॉपी करें',
      copiedScriptFeedback: '108 स्क्रिप्ट कॉपी हो गई',
      call112Label: '112 ERSS',
      call1033Label: '1033 हाईवे',
      familyBeaconCta: 'परिवार को 1-टैप बीकन भेजें',
      familyBeaconSub: 'WhatsApp से गंतव्य अस्पताल, SBAR अलर्ट और स्थिति साझा करें।',
      scriptLinePrefix: 'आपातकाल',
      scriptTimeLabel: 'समय / शुरुआत',
      scriptTargetLabel: 'गंतव्य ER',
      scriptFlagsLabel: 'मुख्य संकेत',
    },
    passportM4: {
      flipToDoctorCta: 'डॉक्टर व्यू दिखाएं',
      flipToPatientCta: 'सामान्य व्यू पर लौटें',
      doctorBannerTitle: 'ER ट्रायज — डॉक्टर व्यू',
      doctorBannerSub:
        'ट्रायज स्टाफ को यह उच्च-कंट्रास्ट सारांश और ABDM QR कोड दिखाएं।',
      abhaLabel: 'ABHA ID',
      notLinkedLabel: 'लिंक नहीं',
      bloodGroupLabel: 'रक्त समूह',
      thinnersLabel: 'खून पतला करने की दवा',
      allergiesLabel: 'एलर्जी',
      standaloneTitle: 'डिवाइस पर ABDM मेडिकल ID',
      standaloneSub:
        'केवल आपके फोन में सुरक्षित। लाइव SBAR फ्लैग जोड़ने के लिए जांच शुरू करें।',
    },
    erDesk: {
      title: 'Prana 108 — लाइव ER ट्रायज डेस्क',
      subtitle: 'आने वाले प्री-अलर्ट, HV-Trust जांच और बे असाइनमेंट।',
      adminBadge: 'ER एडमिन कंसोल',
      demoPreviewBadge: 'लोकल कतार / प्रीव्यू',
      backToCitizenCta: 'ER डेस्क बंद करें',
      refreshCta: 'रीफ्रेश करें',
      simulatePreAlertCta: 'टेस्ट अलर्ट दिखाएं',
      emptyTitle: 'कोई सक्रिय प्री-अलर्ट नहीं',
      emptyBody: '3-सेकंड होल्ड या ट्रायज प्री-अलर्ट यहाँ दिखाई देंगे।',
      anomalyBadge: 'संदिग्ध अलर्ट — कॉलर जांचें',
      acknowledgeBayLabel: 'बे चुनें',
      acknowledgeCta: 'स्वीकार करें और बे तैयार करें',
      flagFalseCta: 'गलत अलर्ट चिह्नित करें',
      statusAcknowledged: 'स्वीकृत',
      statusFlaggedFalse: 'गलत अलर्ट',
    },
    symptomAi: {
      checkingLabel: 'Gemini AI जांच रहा है...',
      insightHeading: 'Gemini AI क्लिनिकल सारांश',
      actionNoteLabel: 'तत्काल सावधानी',
    },
  },
  mr: {
    hospitalHub: {
      addHospitalCta: '+ रुग्णालय जोडा / पडताळा',
      addTitle: 'आपत्कालीन रुग्णालय जोडा',
      addSubtitle:
        'समुदायाने जोडलेली रुग्णालये ER प्रशासकांच्या पडताळणीपर्यंत अपुष्ट राहतात.',
      otpGateTitle: 'रुग्णालय जोडण्यासाठी किंवा पडताळणीसाठी OTP आवश्यक',
      otpGateBody:
        '108 वर कॉल करणे किंवा रुग्णालये पाहणे नेहमी मोफत व लॉगिनशिवाय खुले आहे. +91 OTP फक्त स्पॅम रोखण्यासाठी आहे.',
      verifyOtpCta: '+91 OTP पडताळा',
      nameLabel: 'रुग्णालय / क्लिनिकचे नाव',
      namePlaceholder: 'उदा. जिल्हा शासकीय रुग्णालय आपत्कालीन विभाग',
      areaLabel: 'परिसर / भाग',
      areaPlaceholder: 'उदा. सिव्हिल लाईन्स / स्टेशन रोड',
      phoneLabel: '24x7 आपत्कालीन फोन (किंवा 108)',
      phonePlaceholder: '108 किंवा +91...',
      tierLabel: 'सुविधा स्तर',
      tierTertiary: 'टर्शियरी / सर्वसमावेशक ER',
      tierDistrict: 'जिल्हा / दुय्यम रुग्णालय',
      tierBasic: 'CHC / PHC प्राथमिक स्थिरीकरण',
      govtLabel: 'शासकीय / मोफत आपत्कालीन सेवा',
      pmjayLabel: 'आयुष्मान भारत (PM-JAY) संलग्न',
      notesLabel: '24x7 सुविधा / टीप',
      notesPlaceholder: 'उदा. 24x7 CT स्कॅन, ICU, ट्रॉमा बे',
      submitCta: 'रुग्णालय नोंदवा',
      cancelCta: 'बंद करा',
      submittedLive: 'Prana 108 मॉडरेशन नोंदणीत पाठवले.',
      submittedOffline: 'ऑफलाइन रांगेत जतन केले — नेटवर्क आल्यावर सिंक होईल.',
      verifyButtonLabel: 'ER पडताळा / कळवा',
      verifyTitle: 'ER स्थिती पडताळा किंवा तक्रार नोंदवा',
      verifyConfirmOpen: '24x7 सुरू असल्याची पुष्टी करा',
      verifyPhoneBad: 'चुकीचा / बंद फोन कळवा',
      verifyClosed: 'तात्पुरते बंद असल्याचे कळवा',
      verifyProposedPhonePlaceholder: 'योग्य फोन नंबर (ऐच्छिक)',
      verifyDoneLive: 'HV-Trust मध्ये नोंद झाले.',
      verifyDoneOffline: 'ऑफलाइन रांगेत जतन — ऑनलाइन झाल्यावर सिंक होईल.',
      invalidFieldsError: 'कृपया रुग्णालयाचे नाव आणि परिसर भरा.',
    },
    escalationM4: {
      dispatcherCardTitle: '108 डिस्पॅचर कॉल स्क्रिप्ट',
      dispatcherCardSub:
        '108 उचलल्यावर ही अचूक माहिती वाचा जेणेकरून योग्य रुग्णवाहिका तात्काळ निघेल.',
      copyScriptCta: '108 स्क्रिप्ट कॉपी करा',
      copiedScriptFeedback: '108 स्क्रिप्ट कॉपी झाली',
      call112Label: '112 ERSS',
      call1033Label: '1033 महामार्ग',
      familyBeaconCta: 'कुटुंबाला 1-टॅप बीकन पाठवा',
      familyBeaconSub:
        'WhatsApp द्वारे रुग्णालय, SBAR माहिती आणि आपत्कालीन स्थिती पाठवा.',
      scriptLinePrefix: 'आपत्कालीन स्थिती',
      scriptTimeLabel: 'वेळ / सुरुवात',
      scriptTargetLabel: 'नियोजित ER',
      scriptFlagsLabel: 'महत्त्वाची लक्षणे',
    },
    passportM4: {
      flipToDoctorCta: 'डॉक्टर व्ह्यू दाखवा',
      flipToPatientCta: 'सामान्य व्ह्यूवर या',
      doctorBannerTitle: 'ER ट्रायज — डॉक्टर व्ह्यू',
      doctorBannerSub: 'हा स्पष्ट सारांश आणि ABDM QR कोड थेट ट्रायज डॉक्टरांना दाखवा.',
      abhaLabel: 'ABHA ID',
      notLinkedLabel: 'जोडलेले नाही',
      bloodGroupLabel: 'रक्तगट',
      thinnersLabel: 'रक्त पातळ करणारी औषधे',
      allergiesLabel: 'अॅलर्जी',
      standaloneTitle: 'डिव्हाइसवरील ABDM मेडिकल ID',
      standaloneSub:
        'केवळ या फोनवर सुरक्षित. थेट SBAR लक्षणे जोडण्यासाठी तपासणी सुरू करा.',
    },
    erDesk: {
      title: 'Prana 108 — लाइव्ह ER ट्रायज डेस्क',
      subtitle: 'येणारे प्री-अलर्ट, HV-Trust पडताळणी आणि बे वाटप.',
      adminBadge: 'ER प्रशासक कंसोल',
      demoPreviewBadge: 'स्थानिक रांग / प्रीव्यू',
      backToCitizenCta: 'ER डेस्क बंद करा',
      refreshCta: 'रिफ्रेश करा',
      simulatePreAlertCta: 'चाचणी अलर्ट तयार करा',
      emptyTitle: 'सक्रिय प्री-अलर्ट नाहीत',
      emptyBody: '3-सेकंद होल्ड किंवा ट्रायज प्री-अलर्ट येथे दिसतील.',
      anomalyBadge: 'संशयास्पद अलर्ट — कॉलर तपासा',
      acknowledgeBayLabel: 'बे निवडा',
      acknowledgeCta: 'स्वीकारा आणि बे सज्ज करा',
      flagFalseCta: 'चुकीचा अलर्ट नोंदवा',
      statusAcknowledged: 'स्वीकारले',
      statusFlaggedFalse: 'चुकीचा अलर्ट',
    },
    symptomAi: {
      checkingLabel: 'Gemini AI तपासत आहे...',
      insightHeading: 'Gemini AI क्लिनिकल सारांश',
      actionNoteLabel: 'तात्काळ काळजी',
    },
  },
};

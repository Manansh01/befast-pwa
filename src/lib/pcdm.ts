import type {
  AcuityTier,
  ClinicalTriageVector,
  CoachMode,
  HospitalCapability,
  NeuroSigns,
  PCDMInput,
  Severity,
  SignAnswer,
} from '../types/emergency';

const TIER_RANK: Record<AcuityTier, number> = {
  OBSERVE_CONSERVATIVE: 0,
  URGENT_STABILIZATION: 1,
  HYPERACUTE_SPECIALTY: 2,
  RESUSCITATION_IMMEDIATE: 3,
};

function maxTier(a: AcuityTier, b: AcuityTier): AcuityTier {
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

/**
 * Weighted score promotes up to HYPERACUTE_SPECIALTY only.
 * RESUSCITATION_IMMEDIATE is strictly reserved for explicit immediate
 * life-threat hard overrides (arrest, silent choking, cyanosis, massive bleed,
 * active seizure, dropped AVPU, or anaphylaxis + hypoxia) so awake LVO stroke
 * patients do not lose bypassPrimaryClinic = true.
 */
function tierFromNonResusScore(score: number): AcuityTier {
  if (score >= 40) return 'HYPERACUTE_SPECIALTY';
  if (score >= 1) return 'URGENT_STABILIZATION';
  return 'OBSERVE_CONSERVATIVE';
}

function ans(v: SignAnswer | undefined): SignAnswer {
  return v ?? 'unanswered';
}

function addScore(v: SignAnswer | undefined, yesWeight: number): number {
  if (v === 'yes') return yesWeight;
  if (v === 'unsure') return 15; // Invariant I2 conservative floor
  return 0;
}

function sanitizeLkw(minutes: number | null): number | null {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) {
    return null;
  }
  return Math.floor(minutes);
}

function uniqueOrdered<T>(items: T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/**
 * Algorithm #1 — Prana Clinical Decision Matrix (PCDM).
 * Pure, deterministic, offline clinical triage engine across neuro, cardiac,
 * airway, and trauma emergencies preserving all BE-FAST safety invariants.
 */
export function evaluatePCDM(input: PCDMInput): ClinicalTriageVector {
  const { category, ageGroup, isAloneCaller, onBloodThinners } = input;
  const lkwElapsedMin = sanitizeLkw(input.lkwElapsedMin);
  const isInfant = ageGroup === 'infant_under_1';

  const flags: string[] = [];
  const warnings: string[] = [];
  const caps: HospitalCapability[] = [];

  let score = 0;
  let hardTier: AcuityTier = 'OBSERVE_CONSERVATIVE';
  let hasPositiveSign = false;
  let hasUnsureSign = false;

  // --- 1. UNIVERSAL CARDIAC ARREST OVERRIDE (Across All Categories) ---
  const neuroArrest =
    ans(input.neuro?.droppedResponsiveness) === 'yes' &&
    (ans(input.neuro?.absentOrAgonalBreathing) === 'yes' ||
      ans(input.neuro?.absentOrAgonalBreathing) === 'unsure');

  const isCardiacArrest =
    ans(input.cardiac?.unresponsiveNotBreathing) === 'yes' ||
    ans(input.airway?.unresponsiveNotBreathing) === 'yes' ||
    ans(input.trauma?.unresponsiveNotBreathing) === 'yes' ||
    neuroArrest;

  if (isCardiacArrest) {
    hardTier = 'RESUSCITATION_IMMEDIATE';
    hasPositiveSign = true;
    flags.push('POSSIBLE_ARREST');
    warnings.push(
      'Do NOT stop chest compressions until 108 arrives or clear signs of life return.',
    );
  }

  // --- 2. CATEGORY-SPECIFIC EVALUATION ---
  let timeLabel =
    lkwElapsedMin !== null ? `LKW ${lkwElapsedMin}m` : 'LKW UNKNOWN';

  if (category === 'neuro' && input.neuro) {
    const n = input.neuro;
    const befast: SignAnswer[] = [n.balance, n.eyes, n.face, n.arm, n.speech];
    const befastYesCount = befast.filter((x) => x === 'yes').length;
    const befastUnsureCount = befast.filter((x) => x === 'unsure').length;

    score += addScore(n.balance, 25);
    score += addScore(n.eyes, 25);
    score += addScore(n.face, 30);
    score += addScore(n.arm, 30);
    score += addScore(n.speech, 30);

    const depthSignals: Array<[SignAnswer, number]> = [
      [ans(n.lvoGazeOrSevereMotor), 40],
      [ans(n.worstHeadacheNeckStiff), 45],
      [ans(n.droppedResponsiveness), 50],
      [ans(n.activeSeizure), 50],
      [ans(n.suspectedHypoglycemia), 25],
    ];

    for (const [val, wt] of depthSignals) {
      score += addScore(val, wt);
      if (val === 'yes') hasPositiveSign = true;
      if (val === 'unsure') hasUnsureSign = true;
    }

    if (befastYesCount > 0) {
      hasPositiveSign = true;
      flags.push('BEFAST_POSITIVE');
    } else if (befastUnsureCount > 0) {
      hasUnsureSign = true;
      flags.push('BEFAST_UNSURE_ESCALATION');
    }

    const isLvoSuspect =
      ans(n.lvoGazeOrSevereMotor) === 'yes' ||
      (n.arm === 'yes' && n.speech === 'yes') ||
      befastYesCount >= 3;

    if (isLvoSuspect) {
      score += 30;
      flags.push('LVO_SUSPECT');
    }

    if (ans(n.worstHeadacheNeckStiff) === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('HEMORRHAGIC_FLAG');
    }

    if (ans(n.droppedResponsiveness) === 'yes') {
      hardTier = maxTier(hardTier, 'RESUSCITATION_IMMEDIATE');
      flags.push('REDUCED_CONSCIOUSNESS_AVPU');
    }

    if (ans(n.activeSeizure) === 'yes') {
      hardTier = maxTier(hardTier, 'RESUSCITATION_IMMEDIATE');
      flags.push('ACTIVE_SEIZURE');
      warnings.push(
        'Do NOT put spoons, keys, water, or fingers in the mouth; do NOT restrain limbs.',
      );
    }

    if (
      ans(n.suspectedHypoglycemia) === 'yes' ||
      ans(n.suspectedHypoglycemia) === 'unsure'
    ) {
      flags.push('HYPOGLYCEMIA_SUSPECT');
      warnings.push(
        'Do NOT force sugary drinks if drowsy; tell 108/ER to check blood glucose immediately.',
      );
    }

    if (hasPositiveSign || hasUnsureSign) {
      // 2026 AHA/ASA Acute Ischemic Stroke Windows
      if (lkwElapsedMin === null) {
        score += 10;
        flags.push('UNKNOWN_LKW_WAKEUP');
        timeLabel = 'LKW UNKNOWN (wake-up perfusion protocol)';
        if (befastYesCount > 0) {
          hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
        }
      } else if (lkwElapsedMin <= 270) {
        score += 20;
        flags.push('IVT_WINDOW_OPEN');
        if (isLvoSuspect) flags.push('EVT_WINDOW_OPEN');
        timeLabel = `LKW ${lkwElapsedMin}m (IVT WINDOW <=4.5h)`;
        if (befastYesCount > 0) {
          hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
        }
      } else if (lkwElapsedMin <= 540) {
        score += 15;
        flags.push('EXTENDED_IVT_WINDOW_4_5_TO_9H', 'EVT_WINDOW_OPEN');
        timeLabel = `LKW ${lkwElapsedMin}m (4.5-9h EXTENDED IVT/EVT)`;
        if (befastYesCount > 0) {
          hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
        }
      } else if (lkwElapsedMin <= 1440) {
        score += 10;
        flags.push('LATE_EVT_WINDOW_24H');
        timeLabel = `LKW ${lkwElapsedMin}m (9-24h EVT PERFUSION)`;
        if (isLvoSuspect || befastYesCount >= 2) {
          hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
        }
      } else {
        flags.push('POST_HYPERACUTE_WINDOW');
        timeLabel = `LKW >24h (${lkwElapsedMin}m, post-window)`;
      }

      if (onBloodThinners === 'yes') {
        score += 20;
        flags.push('ANTICOAGULANT_RISK');
        if (befastYesCount > 0) {
          hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
        }
      }

      caps.push('stroke_center');
      const needsEvt =
        (isLvoSuspect || befastYesCount >= 2) &&
        (lkwElapsedMin === null || lkwElapsedMin <= 1440);
      if (needsEvt) caps.push('thrombectomy_24x7');

      warnings.push(
        'Do NOT give food, water, sugar, or oral medicines (high choking/aspiration risk).',
        'Do NOT give aspirin or blood thinners—brain bleed must be ruled out by CT first.',
        'Do NOT wait to see if symptoms improve or let the patient sleep it off.',
      );
    }
  } else if (category === 'cardiac' && input.cardiac) {
    const c = input.cardiac;
    const cardiacSignals: Array<[SignAnswer, number]> = [
      [c.unresponsiveNotBreathing, 100],
      [c.chestPainPressure, 45],
      [c.shockPaleClammy, 50],
      [c.acuteBreathlessnessAtRest, 35],
      [c.coldSweatNauseaFaint, 25],
    ];

    for (const [val, wt] of cardiacSignals) {
      score += addScore(val, wt);
      if (val === 'yes') hasPositiveSign = true;
      if (val === 'unsure') hasUnsureSign = true;
    }

    if (c.chestPainPressure === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('ACUTE_CORONARY_SUSPECT');
    }
    if (c.shockPaleClammy === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('CARDIOGENIC_SHOCK_CUES');
    }
    if (
      c.chestPainPressure === 'yes' &&
      (c.coldSweatNauseaFaint === 'yes' ||
        c.acuteBreathlessnessAtRest === 'yes')
    ) {
      score += 20;
      flags.push('STEMI_HIGH_PROB');
    }

    if (hasPositiveSign || hasUnsureSign) {
      if (lkwElapsedMin !== null && lkwElapsedMin <= 120) {
        score += 10;
        flags.push('STEMI_GOLDEN_WINDOW');
        timeLabel = `Onset ${lkwElapsedMin}m (PCI GOLDEN WINDOW)`;
      } else if (lkwElapsedMin !== null && lkwElapsedMin <= 720) {
        flags.push('STEMI_REPERFUSION_WINDOW');
        timeLabel = `Onset ${lkwElapsedMin}m (<=12h PCI WINDOW)`;
      } else {
        flags.push('CARDIAC_ONSET_LATE_OR_UNKNOWN');
      }

      if (onBloodThinners === 'yes') {
        score += 10;
        flags.push('ANTICOAGULANT_RISK');
      }

      caps.push('cath_lab_24x7');
      // Clinical Guardrail: NEVER auto-instruct aspirin
      warnings.push(
        'Ask 108 doctor before aspirin; never give if bleeding, allergy, or stroke is suspected.',
        'Do NOT let the patient walk, climb stairs, or drive themselves to the hospital.',
        'Do NOT dismiss chest pain as gas/acidity or delay for home remedies.',
      );
    }
  } else if (category === 'airway' && input.airway) {
    const a = input.airway;
    const airwaySignals: Array<[SignAnswer, number]> = [
      [ans(a.unresponsiveNotBreathing), 100],
      [a.silentChoking, 90],
      [a.cyanosisOrNoSentences, 80],
      [a.drowningOrSmoke, 65],
      [a.anaphylaxisAirwaySwelling, 55],
      [a.forcefulCoughing, 20],
    ];

    for (const [val, wt] of airwaySignals) {
      score += addScore(val, wt);
      if (val === 'yes') hasPositiveSign = true;
      if (val === 'unsure') hasUnsureSign = true;
    }

    if (a.silentChoking === 'yes') {
      hardTier = maxTier(hardTier, 'RESUSCITATION_IMMEDIATE');
      flags.push('COMPLETE_AIRWAY_OBSTRUCTION');
    }
    if (a.cyanosisOrNoSentences === 'yes') {
      hardTier = maxTier(hardTier, 'RESUSCITATION_IMMEDIATE');
      flags.push('HYPOXIA_CYANOSIS');
    }
    if (a.drowningOrSmoke === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('INHALATION_OR_DROWNING');
    }
    if (a.anaphylaxisAirwaySwelling === 'yes') {
      hardTier = maxTier(
        hardTier,
        a.cyanosisOrNoSentences === 'yes'
          ? 'RESUSCITATION_IMMEDIATE'
          : 'URGENT_STABILIZATION',
      );
      flags.push('ANAPHYLAXIS_SUSPECT');
      if (a.cyanosisOrNoSentences === 'yes') {
        flags.push('ANAPHYLAXIS_SHOCK_RISK');
      }
      warnings.push(
        'Do NOT stand the patient upright suddenly; lay flat unless breathing worsens.',
      );
    }
    if (a.forcefulCoughing === 'yes' && a.silentChoking !== 'yes') {
      flags.push('PARTIAL_AIRWAY_OBSTRUCTION');
      warnings.push(
        'Do NOT slap the back or give abdominal thrusts while coughing forcefully; encourage coughing.',
      );
    }

    if (hasPositiveSign || hasUnsureSign) {
      if (isInfant) score += 10;
      caps.push('respiratory_icu');
      warnings.push('Do NOT perform blind finger sweeps inside the mouth.');
      if (
        isInfant &&
        (a.silentChoking === 'yes' || a.silentChoking === 'unsure')
      ) {
        warnings.push(
          'Do NOT perform abdominal thrusts (Heimlich) on an infant under 1 year—alternate 5 back blows and 5 chest thrusts using the heel of one hand.',
        );
      }
    }
  } else if (category === 'trauma' && input.trauma) {
    const t = input.trauma;
    const traumaSignals: Array<[SignAnswer, number]> = [
      [ans(t.unresponsiveNotBreathing), 100],
      [t.massiveArterialBleed, 90],
      [t.cSpineOrHighEnergy, 50],
      [t.severeHeadInjury, 55],
      [t.majorBurns, 50],
      [t.snakebite, 45],
      [ans(t.penetratingOrImpaled), 60],
    ];

    for (const [val, wt] of traumaSignals) {
      score += addScore(val, wt);
      if (val === 'yes') hasPositiveSign = true;
      if (val === 'unsure') hasUnsureSign = true;
    }

    if (t.massiveArterialBleed === 'yes') {
      hardTier = maxTier(hardTier, 'RESUSCITATION_IMMEDIATE');
      flags.push('MASSIVE_HEMORRHAGE');
      warnings.push(
        'Do NOT remove blood-soaked cloth—stack fresh dressings on top and maintain firm pressure.',
      );
    }
    if (t.cSpineOrHighEnergy === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('CSPINE_HIGH_ENERGY_TRAUMA');
      warnings.push(
        'Do NOT elevate, twist, or move suspected neck/spine injury unless in immediate danger.',
      );
    }
    if (ans(t.penetratingOrImpaled) === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('PENETRATING_TORSO_OR_IMPALED');
      warnings.push(
        'Do NOT pull out any embedded/impaled object; stabilize it in place.',
      );
    }
    if (t.severeHeadInjury === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('SEVERE_HEAD_TRAUMA');
    }
    if (t.majorBurns === 'yes') {
      hardTier = maxTier(hardTier, 'HYPERACUTE_SPECIALTY');
      flags.push('MAJOR_BURNS');
      warnings.push(
        'Do NOT apply toothpaste, ice, butter, oil, or pop burn blisters.',
      );
    }
    if (t.snakebite === 'yes') {
      hardTier = maxTier(hardTier, 'URGENT_STABILIZATION');
      flags.push('SNAKEBITE_ENVENOMATION');
      warnings.push(
        'Do NOT cut or tourniquet snakebite, suck venom, or apply herbal remedies; immobilize the limb.',
      );
    }

    if (hasPositiveSign || hasUnsureSign) {
      if (lkwElapsedMin !== null && lkwElapsedMin <= 60) {
        score += 10;
        flags.push('TRAUMA_GOLDEN_HOUR');
        timeLabel = `Injury ${lkwElapsedMin}m (GOLDEN HOUR)`;
      }
      if (onBloodThinners === 'yes') {
        score += t.severeHeadInjury === 'yes' ? 25 : 15;
        flags.push('ANTICOAGULANT_RISK');
        if (t.severeHeadInjury === 'yes') {
          flags.push('INTRACRANIAL_BLEED_HIGH_RISK');
        }
      }

      const isIsolatedSnakebite =
        t.snakebite === 'yes' &&
        t.massiveArterialBleed !== 'yes' &&
        t.cSpineOrHighEnergy !== 'yes' &&
        t.severeHeadInjury !== 'yes' &&
        t.majorBurns !== 'yes' &&
        ans(t.penetratingOrImpaled) !== 'yes';

      if (isIsolatedSnakebite) {
        caps.push('stabilization_basic', 'respiratory_icu');
      } else {
        caps.push('trauma_level_1');
      }
    }
  }

  // --- 3. RESOLVE ACUITY TIER & SEVERITY (Invariants I1 & I2) ---
  let finalTier: AcuityTier;
  if (!hasPositiveSign && !hasUnsureSign) {
    finalTier = 'OBSERVE_CONSERVATIVE';
  } else if (!hasPositiveSign && hasUnsureSign) {
    // Pure unsure-only red flags escalate conservatively to URGENT_STABILIZATION
    finalTier = 'URGENT_STABILIZATION';
  } else {
    finalTier = maxTier(hardTier, tierFromNonResusScore(score));
  }

  const severity: Severity =
    finalTier === 'OBSERVE_CONSERVATIVE'
      ? 'LOW_SUSPICION_MONITOR'
      : 'EMERGENCY_ESCALATE';

  // --- 4. BYPASS PRIMARY CLINIC RESOLUTION ---
  let bypassPrimaryClinic = false;

  if (
    severity === 'LOW_SUSPICION_MONITOR' ||
    finalTier === 'URGENT_STABILIZATION'
  ) {
    bypassPrimaryClinic = false;
    caps.push('stabilization_basic');
  } else if (finalTier === 'RESUSCITATION_IMMEDIATE') {
    // Stabilization-first at closest ER beats long transport delay
    bypassPrimaryClinic = false;
    caps.push('stabilization_basic');
  } else {
    // HYPERACUTE_SPECIALTY
    const isSnakebiteOnly =
      category === 'trauma' &&
      input.trauma?.snakebite === 'yes' &&
      input.trauma?.massiveArterialBleed !== 'yes' &&
      input.trauma?.cSpineOrHighEnergy !== 'yes' &&
      input.trauma?.severeHeadInjury !== 'yes' &&
      input.trauma?.majorBurns !== 'yes' &&
      ans(input.trauma?.penetratingOrImpaled) !== 'yes';

    const isAirwayStabilizationFirst = category === 'airway';

    if (isSnakebiteOnly || isAirwayStabilizationFirst) {
      bypassPrimaryClinic = false;
      caps.push('stabilization_basic');
    } else {
      bypassPrimaryClinic = true;
    }
  }

  // --- 5. COACH MODE PRIORITY LADDER (Mandatory Pediatric Branching) ---
  let coachMode: CoachMode = 'none';
  if (isCardiacArrest) {
    coachMode = isInfant ? 'cpr_infant' : 'cpr_adult';
  } else if (
    category === 'airway' &&
    (input.airway?.silentChoking === 'yes' ||
      (input.airway?.silentChoking === 'unsure' &&
        input.airway?.forcefulCoughing !== 'yes'))
  ) {
    coachMode = isInfant ? 'choking_infant' : 'choking_adult';
  } else if (
    category === 'trauma' &&
    input.trauma?.massiveArterialBleed === 'yes'
  ) {
    coachMode = 'bleeding_tourniquet';
  }

  // --- 6. CONTEXTUAL FLAGS & WARNINGS ---
  if (isInfant) flags.push('PEDIATRIC_INFANT_UNDER_1');
  if (severity === 'EMERGENCY_ESCALATE') {
    if (onBloodThinners === 'yes') {
      warnings.push(
        'Inform 108 and ER immediately that the patient takes blood thinners.',
      );
    }
    if (isAloneCaller) {
      flags.push('ALONE_CALLER');
      warnings.push(
        'Put 108 on speakerphone, unlock the front door now, and do NOT drive yourself.',
      );
    }
  }

  const finalFlags = uniqueOrdered(flags);
  const finalWarnings = uniqueOrdered(warnings);
  const finalCaps = uniqueOrdered(caps).filter((c) =>
    bypassPrimaryClinic ? c !== 'stabilization_basic' : true,
  );

  // --- 7. CONCISE 1-LINE SBAR ER BRIEFING ---
  const ageTag = isInfant ? 'INFANT <1Y' : 'ADULT/CHILD';
  const flagStr =
    finalFlags.length > 0 ? finalFlags.join(', ') : 'NO_RED_FLAGS';
  const capStr = finalCaps.join('+');
  const erBriefingSummary =
    severity === 'LOW_SUSPICION_MONITOR'
      ? `[${category.toUpperCase()} | ${finalTier}] ${ageTag}, no critical red flags reported; monitor closely and re-evaluate if symptoms appear.`
      : `[${category.toUpperCase()} | ${finalTier}] ${ageTag} | ${timeLabel} | Flags: ${flagStr} | BloodThinners: ${onBloodThinners.toUpperCase()} | Coach: ${coachMode} | Route: ${
          bypassPrimaryClinic ? 'BYPASS_PHC -> ' : 'NEAREST_STABILIZE/SPEC -> '
        }${capStr}`;

  return {
    category,
    severity,
    acuityTier: finalTier,
    bypassPrimaryClinic,
    requiredCapabilities: finalCaps,
    clinicalFlags: finalFlags,
    coachMode,
    stopWarnings: finalWarnings,
    lkwElapsedMin,
    erBriefingSummary,
  };
}

/**
 * Backward-compatible helper for legacy BE-FAST callers.
 */
export function evaluateBefastCompat(
  signs: Pick<NeuroSigns, 'balance' | 'eyes' | 'face' | 'arm' | 'speech'>,
  lkwElapsedMin: number | null = null,
): ClinicalTriageVector {
  return evaluatePCDM({
    category: 'neuro',
    ageGroup: 'adult_child',
    isAloneCaller: false,
    lkwElapsedMin,
    onBloodThinners: 'unknown',
    neuro: signs,
  });
}

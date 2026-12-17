import { describe, expect, it } from 'vitest';
import { BEFAST_ANSWERS, evaluateBefast } from '../../engine/triageEngine';
import type {
  AirwaySigns,
  CardiacSigns,
  NeuroSigns,
  PCDMInput,
  TraumaSigns,
} from '../../types/emergency';
import { evaluateBefastCompat, evaluatePCDM } from '../pcdm';

const CLEAR_NEURO: NeuroSigns = {
  balance: 'no',
  eyes: 'no',
  face: 'no',
  arm: 'no',
  speech: 'no',
  lvoGazeOrSevereMotor: 'no',
  worstHeadacheNeckStiff: 'no',
  droppedResponsiveness: 'no',
  absentOrAgonalBreathing: 'no',
  activeSeizure: 'no',
  suspectedHypoglycemia: 'no',
};

const CLEAR_CARDIAC: CardiacSigns = {
  unresponsiveNotBreathing: 'no',
  chestPainPressure: 'no',
  coldSweatNauseaFaint: 'no',
  acuteBreathlessnessAtRest: 'no',
  shockPaleClammy: 'no',
};

const CLEAR_AIRWAY: AirwaySigns = {
  unresponsiveNotBreathing: 'no',
  silentChoking: 'no',
  forcefulCoughing: 'no',
  anaphylaxisAirwaySwelling: 'no',
  cyanosisOrNoSentences: 'no',
  drowningOrSmoke: 'no',
};

const CLEAR_TRAUMA: TraumaSigns = {
  unresponsiveNotBreathing: 'no',
  massiveArterialBleed: 'no',
  cSpineOrHighEnergy: 'no',
  severeHeadInjury: 'no',
  majorBurns: 'no',
  snakebite: 'no',
  penetratingOrImpaled: 'no',
};

describe('Algorithm #1 — PCDM (Prana Clinical Decision Matrix)', () => {
  it('verifies all 1,024 BE-FAST combinations with 781 positive / 211 unsure / 32 conservative and legacy parity', () => {
    let total = 0;
    let positiveEscalations = 0;
    let unsureOnlyEscalations = 0;
    let conservative = 0;

    for (const balance of BEFAST_ANSWERS) {
      for (const eyes of BEFAST_ANSWERS) {
        for (const face of BEFAST_ANSWERS) {
          for (const arm of BEFAST_ANSWERS) {
            for (const speech of BEFAST_ANSWERS) {
              total += 1;
              const signs = { balance, eyes, face, arm, speech };
              const hasYes = Object.values(signs).includes('yes');
              const hasUnsure = Object.values(signs).includes('unsure');

              const vector = evaluateBefastCompat(signs, 90);
              const legacy = evaluateBefast(signs);

              expect(legacy.severity).toBe(vector.severity);

              if (hasYes) {
                positiveEscalations += 1;
                expect(vector.severity).toBe('EMERGENCY_ESCALATE');
                expect(vector.acuityTier).toBe('HYPERACUTE_SPECIALTY');
                expect(vector.bypassPrimaryClinic).toBe(true);
                expect(vector.requiredCapabilities).toContain('stroke_center');
                expect(vector.coachMode).toBe('none');
              } else if (hasUnsure) {
                unsureOnlyEscalations += 1;
                expect(vector.severity).toBe('EMERGENCY_ESCALATE');
                expect(vector.acuityTier).toBe('URGENT_STABILIZATION');
                expect(vector.bypassPrimaryClinic).toBe(false);
                expect(vector.requiredCapabilities).toContain(
                  'stabilization_basic',
                );
              } else {
                conservative += 1;
                expect(vector.severity).toBe('LOW_SUSPICION_MONITOR');
                expect(vector.acuityTier).toBe('OBSERVE_CONSERVATIVE');
                expect(vector.bypassPrimaryClinic).toBe(false);
              }
            }
          }
        }
      }
    }

    expect(total).toBe(1024);
    expect(positiveEscalations).toBe(781);
    expect(unsureOnlyEscalations).toBe(211);
    expect(conservative).toBe(32);
  });

  it('enforces cardiac arrest override and adult vs infant CPR coach branching across categories', () => {
    const adultCardiac = evaluatePCDM({
      category: 'cardiac',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 5,
      onBloodThinners: 'no',
      cardiac: { ...CLEAR_CARDIAC, unresponsiveNotBreathing: 'yes' },
    });
    expect(adultCardiac.acuityTier).toBe('RESUSCITATION_IMMEDIATE');
    expect(adultCardiac.bypassPrimaryClinic).toBe(false);
    expect(adultCardiac.coachMode).toBe('cpr_adult');
    expect(adultCardiac.clinicalFlags).toContain('POSSIBLE_ARREST');

    const infantCardiac = evaluatePCDM({
      category: 'cardiac',
      ageGroup: 'infant_under_1',
      isAloneCaller: false,
      lkwElapsedMin: 2,
      onBloodThinners: 'no',
      cardiac: { ...CLEAR_CARDIAC, unresponsiveNotBreathing: 'yes' },
    });
    expect(infantCardiac.acuityTier).toBe('RESUSCITATION_IMMEDIATE');
    expect(infantCardiac.coachMode).toBe('cpr_infant');
    expect(infantCardiac.clinicalFlags).toContain('PEDIATRIC_INFANT_UNDER_1');

    const neuroArrest = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 15,
      onBloodThinners: 'no',
      neuro: {
        ...CLEAR_NEURO,
        droppedResponsiveness: 'yes',
        absentOrAgonalBreathing: 'unsure',
      },
    });
    expect(neuroArrest.acuityTier).toBe('RESUSCITATION_IMMEDIATE');
    expect(neuroArrest.coachMode).toBe('cpr_adult');
  });

  it('branches airway choking coaches safely for adult vs infant and partial forceful coughing', () => {
    const adultChoke = evaluatePCDM({
      category: 'airway',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 1,
      onBloodThinners: 'no',
      airway: { ...CLEAR_AIRWAY, silentChoking: 'yes' },
    });
    expect(adultChoke.coachMode).toBe('choking_adult');
    expect(adultChoke.acuityTier).toBe('RESUSCITATION_IMMEDIATE');
    expect(adultChoke.bypassPrimaryClinic).toBe(false);

    const infantChoke = evaluatePCDM({
      category: 'airway',
      ageGroup: 'infant_under_1',
      isAloneCaller: false,
      lkwElapsedMin: 1,
      onBloodThinners: 'no',
      airway: { ...CLEAR_AIRWAY, silentChoking: 'yes' },
    });
    expect(infantChoke.coachMode).toBe('choking_infant');
    expect(
      infantChoke.stopWarnings.some((w) =>
        w.includes('Do NOT perform abdominal thrusts (Heimlich) on an infant'),
      ),
    ).toBe(true);

    const partialCough = evaluatePCDM({
      category: 'airway',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 2,
      onBloodThinners: 'no',
      airway: { ...CLEAR_AIRWAY, forcefulCoughing: 'yes' },
    });
    expect(partialCough.coachMode).toBe('none');
    expect(partialCough.severity).toBe('EMERGENCY_ESCALATE');
    expect(
      partialCough.stopWarnings.some((w) =>
        w.includes('Do NOT slap the back or give abdominal thrusts'),
      ),
    ).toBe(true);
  });

  it('enforces cardiac aspirin safety guardrail and STEMI cath-lab bypass', () => {
    const chestPain = evaluatePCDM({
      category: 'cardiac',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 45,
      onBloodThinners: 'no',
      cardiac: {
        ...CLEAR_CARDIAC,
        chestPainPressure: 'yes',
        coldSweatNauseaFaint: 'yes',
      },
    });
    expect(chestPain.acuityTier).toBe('HYPERACUTE_SPECIALTY');
    expect(chestPain.bypassPrimaryClinic).toBe(true);
    expect(chestPain.requiredCapabilities).toContain('cath_lab_24x7');
    expect(chestPain.clinicalFlags).toContain('STEMI_HIGH_PROB');
    expect(
      chestPain.stopWarnings.some((w) =>
        w.startsWith('Ask 108 doctor before aspirin;'),
      ),
    ).toBe(true);
  });

  it('handles trauma hemorrhage, snakebite, head injury + blood thinners, and alone caller mode', () => {
    const arterialBleed = evaluatePCDM({
      category: 'trauma',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 10,
      onBloodThinners: 'no',
      trauma: { ...CLEAR_TRAUMA, massiveArterialBleed: 'yes' },
    });
    expect(arterialBleed.coachMode).toBe('bleeding_tourniquet');
    expect(arterialBleed.acuityTier).toBe('RESUSCITATION_IMMEDIATE');
    expect(arterialBleed.bypassPrimaryClinic).toBe(false);

    const snakebite = evaluatePCDM({
      category: 'trauma',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 20,
      onBloodThinners: 'no',
      trauma: { ...CLEAR_TRAUMA, snakebite: 'yes' },
    });
    expect(snakebite.bypassPrimaryClinic).toBe(false);
    expect(snakebite.requiredCapabilities).toContain('stabilization_basic');
    expect(
      snakebite.stopWarnings.some((w) =>
        w.includes('Do NOT cut or tourniquet snakebite'),
      ),
    ).toBe(true);

    const headThinnersAlone = evaluatePCDM({
      category: 'trauma',
      ageGroup: 'adult_child',
      isAloneCaller: true,
      lkwElapsedMin: 25,
      onBloodThinners: 'yes',
      trauma: { ...CLEAR_TRAUMA, severeHeadInjury: 'yes' },
    });
    expect(headThinnersAlone.clinicalFlags).toContain(
      'INTRACRANIAL_BLEED_HIGH_RISK',
    );
    expect(headThinnersAlone.clinicalFlags).toContain('ALONE_CALLER');
    expect(headThinnersAlone.bypassPrimaryClinic).toBe(true);
    expect(
      headThinnersAlone.stopWarnings.some((w) =>
        w.includes('Put 108 on speakerphone, unlock the front door'),
      ),
    ).toBe(true);
  });

  it('classifies AHA/ASA stroke LKW time windows and sanitizes invalid/negative LKW values', () => {
    const lvoBase: NeuroSigns = {
      ...CLEAR_NEURO,
      arm: 'yes',
      speech: 'yes',
    };

    const ivtOpen = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 120,
      onBloodThinners: 'no',
      neuro: lvoBase,
    });
    expect(ivtOpen.clinicalFlags).toContain('IVT_WINDOW_OPEN');
    expect(ivtOpen.clinicalFlags).toContain('EVT_WINDOW_OPEN');
    expect(ivtOpen.requiredCapabilities).toContain('thrombectomy_24x7');

    const extWindow = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 400,
      onBloodThinners: 'no',
      neuro: lvoBase,
    });
    expect(extWindow.clinicalFlags).toContain('EXTENDED_IVT_WINDOW_4_5_TO_9H');

    const lateEvt = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 900,
      onBloodThinners: 'no',
      neuro: lvoBase,
    });
    expect(lateEvt.clinicalFlags).toContain('LATE_EVT_WINDOW_24H');

    const postWindow = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: 1600,
      onBloodThinners: 'no',
      neuro: { ...CLEAR_NEURO, face: 'yes' },
    });
    expect(postWindow.clinicalFlags).toContain('POST_HYPERACUTE_WINDOW');

    const invalidLkw = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: -10,
      onBloodThinners: 'no',
      neuro: { ...CLEAR_NEURO, face: 'yes' },
    });
    expect(invalidLkw.lkwElapsedMin).toBeNull();
    expect(invalidLkw.clinicalFlags).toContain('UNKNOWN_LKW_WAKEUP');

    const nanLkw = evaluatePCDM({
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: false,
      lkwElapsedMin: Number.NaN,
      onBloodThinners: 'no',
      neuro: { ...CLEAR_NEURO, face: 'yes' },
    });
    expect(nanLkw.lkwElapsedMin).toBeNull();
  });

  it('satisfies Invariant I4 (pure deterministic output without side effects)', () => {
    const input: PCDMInput = {
      category: 'neuro',
      ageGroup: 'adult_child',
      isAloneCaller: true,
      lkwElapsedMin: 185.9,
      onBloodThinners: 'yes',
      neuro: {
        ...CLEAR_NEURO,
        face: 'yes',
        arm: 'yes',
        speech: 'unsure',
        activeSeizure: 'no',
      },
    };
    const snapshot = JSON.stringify(input);
    const run1 = evaluatePCDM(input);
    const run2 = evaluatePCDM(input);

    expect(run1).toEqual(run2);
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(run1.lkwElapsedMin).toBe(185);
  });
});

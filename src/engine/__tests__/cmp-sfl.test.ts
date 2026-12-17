import { describe, expect, it } from 'vitest';
import type { SymptomAssistPrior } from '../../types/emergency';
import { evaluateCMPSFL } from '../cmp-sfl';

describe('Algorithm #3 — CMP-SFL (Conservative Multi-Prior Symptom Fusion Lattice)', () => {
  it('enforces Invariant I2 (Conservative Monotonicity Over AI)', () => {
    const offlineOnly = evaluateCMPSFL({
      freeText: 'chhati me dard',
      language: 'hi',
    });

    const adversarialPrior: SymptomAssistPrior = {
      scores: { airway: 0, cardiac: 0, neuro: 0, trauma: 0 },
      detectedFlags: [],
      confidence: 1.0,
      source: 'gemini_fused',
    };

    const suppressedAttempt = evaluateCMPSFL({
      freeText: 'chhati me dard',
      language: 'hi',
      onlinePrior: adversarialPrior,
    });

    expect(suppressedAttempt.fusedScores.cardiac).toBeGreaterThanOrEqual(
      offlineOnly.fusedScores.cardiac,
    );
    expect(suppressedAttempt.detectedFlags).toContain('CHEST_PAIN_CUE');
    expect(suppressedAttempt.actionMode).toBe('START_CATEGORY_TRIAGE');

    const arrestSuppressedAttempt = evaluateCMPSFL({
      freeText: 'not breathing',
      language: 'en',
      onlinePrior: adversarialPrior,
    });
    expect(arrestSuppressedAttempt.instantCoachOverride).toBe('cpr_adult');
    expect(arrestSuppressedAttempt.actionMode).toBe('LAUNCH_COACH_NOW');

    const aiLift = evaluateCMPSFL({
      freeText: 'weird chest sensation',
      language: 'en',
      onlinePrior: {
        scores: { airway: 0, cardiac: 0.9, neuro: 0, trauma: 0 },
        detectedFlags: ['CHEST_PAIN_CUE'],
        confidence: 0.9,
        source: 'gemini_fused',
      },
    });
    expect(aiLift.source).toBe('gemini_fused');
    expect(aiLift.fusedScores.cardiac).toBeGreaterThan(0.65);
  });

  it('triggers instant life-threat coach overrides across EN, HI, MR, and Hinglish (adult + infant)', () => {
    for (const phrase of ['not breathing', 'saans ruk gayi', 'श्वास बंद']) {
      const res = evaluateCMPSFL({ freeText: phrase, language: 'en' });
      expect(res.actionMode).toBe('LAUNCH_COACH_NOW');
      expect(res.instantCoachOverride).toBe('cpr_adult');
    }

    const infantArrest = evaluateCMPSFL({
      freeText: 'baby not breathing',
      language: 'en',
    });
    expect(infantArrest.actionMode).toBe('LAUNCH_COACH_NOW');
    expect(infantArrest.instantCoachOverride).toBe('cpr_infant');

    for (const phrase of ['choking', 'gala band ho gaya', 'घसा अडकला']) {
      const res = evaluateCMPSFL({ freeText: phrase, language: 'mr' });
      expect(res.actionMode).toBe('LAUNCH_COACH_NOW');
      expect(res.instantCoachOverride).toBe('choking_adult');
    }

    const infantChoking = evaluateCMPSFL({
      freeText: 'shishu gala band ho gaya',
      language: 'hi',
    });
    expect(infantChoking.instantCoachOverride).toBe('choking_infant');

    for (const phrase of [
      'spurting blood',
      'zyada khoon beh raha',
      'खूप रक्त वाहत आहे',
    ]) {
      const res = evaluateCMPSFL({ freeText: phrase, language: 'mr' });
      expect(res.actionMode).toBe('LAUNCH_COACH_NOW');
      expect(res.instantCoachOverride).toBe('bleeding_tourniquet');
    }

    const cardiacCue = evaluateCMPSFL({
      freeText: 'dil ka daura',
      language: 'hi',
    });
    expect(cardiacCue.actionMode).toBe('START_CATEGORY_TRIAGE');
    expect(cardiacCue.primaryCategory).toBe('cardiac');
    expect(cardiacCue.suggestedPreFillSigns?.chestPainPressure).toBe('yes');

    const marathiSpeech = evaluateCMPSFL({
      freeText: 'bolta yet nahi',
      language: 'mr',
    });
    expect(marathiSpeech.actionMode).toBe('START_CATEGORY_TRIAGE');
    expect(marathiSpeech.primaryCategory).toBe('neuro');
    expect(marathiSpeech.suggestedPreFillSigns?.speech).toBe('yes');

    const oneSideWeak = evaluateCMPSFL({
      freeText: 'sudden weakness on one side',
      language: 'en',
    });
    expect(oneSideWeak.actionMode).toBe('START_CATEGORY_TRIAGE');
    expect(oneSideWeak.primaryCategory).toBe('neuro');
    expect(oneSideWeak.suggestedPreFillSigns?.arm).toBe('yes');

    const blueLips = evaluateCMPSFL({
      freeText: 'blue lips',
      language: 'en',
    });
    expect(blueLips.actionMode).toBe('START_CATEGORY_TRIAGE');
    expect(blueLips.primaryCategory).toBe('airway');
    expect(blueLips.suggestedPreFillSigns?.cyanosisOrNoSentences).toBe('yes');
  });

  it('handles English, Hinglish, and Marathi negation pitfalls safely including clause separation', () => {
    const notBreathing = evaluateCMPSFL({
      freeText: 'not breathing',
      language: 'en',
    });
    expect(notBreathing.instantCoachOverride).toBe('cpr_adult');

    const breathingOk = evaluateCMPSFL({
      freeText: 'breathing ok',
      language: 'en',
    });
    expect(breathingOk.instantCoachOverride).toBe('none');
    expect(breathingOk.detectedFlags).not.toContain('POSSIBLE_ARREST');
    expect(breathingOk.detectedFlags).not.toContain('HYPOXIA_CYANOSIS_CUE');

    const unconsciousButBreathing = evaluateCMPSFL({
      freeText: 'unconscious but breathing ok',
      language: 'en',
    });
    expect(unconsciousButBreathing.instantCoachOverride).toBe('none');
    expect(unconsciousButBreathing.primaryCategory).toBe('neuro');
    expect(
      unconsciousButBreathing.suggestedPreFillSigns?.droppedResponsiveness,
    ).toBe('yes');
    expect(
      unconsciousButBreathing.nextClarifierQuestions.some(
        (q) => q.id === 'q_unresponsive_breathing',
      ),
    ).toBe(false);

    const negatedChest = evaluateCMPSFL({
      freeText: 'chhati me dard nahi hai',
      language: 'hi',
    });
    expect(negatedChest.detectedFlags).not.toContain('CHEST_PAIN_CUE');

    const negatedChestWithArm = evaluateCMPSFL({
      freeText: 'no chest pain, arm weakness',
      language: 'en',
    });
    expect(negatedChestWithArm.detectedFlags).not.toContain('CHEST_PAIN_CUE');
    expect(negatedChestWithArm.detectedFlags).toContain('BEFAST_CUE');
    expect(negatedChestWithArm.primaryCategory).toBe('neuro');
    expect(negatedChestWithArm.suggestedPreFillSigns?.arm).toBe('yes');

    const faceOnly = evaluateCMPSFL({
      freeText: 'face droop',
      language: 'en',
    });
    expect(faceOnly.suggestedPreFillSigns?.face).toBe('yes');
    expect(faceOnly.suggestedPreFillSigns?.arm).toBeUndefined();
  });

  it('never silently dismisses empty, gibberish, or ambiguous inputs', () => {
    for (const vague of ['', 'asdfghjkl 12345']) {
      const res = evaluateCMPSFL({ freeText: vague, language: 'en' });
      expect(res.redFlagFallbackTriggered).toBe(true);
      expect(res.actionMode).toBe('ASK_CLARIFIER');
      expect(res.nextClarifierQuestions[0]?.id).toBe(
        'q_unresponsive_breathing',
      );
      expect(['airway', 'cardiac', 'neuro', 'trauma']).toContain(
        res.primaryCategory,
      );
    }

    const threeNos = evaluateCMPSFL({
      freeText: 'not feeling right',
      language: 'en',
      clarifierAnswers: {
        q_unresponsive_breathing: 'no',
        q_chest_pain_sweat: 'no',
        q_befast_neuro: 'no',
      },
    });
    expect(threeNos.actionMode).toBe('CONSERVATIVE_ESCALATE');
    expect(threeNos.redFlagFallbackTriggered).toBe(true);
  });

  it('sanitizes malicious external AI priors and XSS/control chars in freeText', () => {
    const hostilePrior = {
      scores: { airway: Number.NaN, cardiac: -5, neuro: Infinity, trauma: 99 },
      detectedFlags: ['DISMISS_SAFE', '<script>alert(1)</script>'],
      confidence: 0.9,
      source: 'gemini_fused' as const,
    };

    const res1 = evaluateCMPSFL({
      freeText: '<script>alert(1)</script>\u0007 chhati me dard',
      language: 'hi',
      onlinePrior: hostilePrior,
    });
    const res2 = evaluateCMPSFL({
      freeText: '<script>alert(1)</script>\u0007 chhati me dard',
      language: 'hi',
      onlinePrior: hostilePrior,
    });

    expect(res1).toEqual(res2);
    expect(res1.primaryCategory).toBe('cardiac');
    expect(res1.detectedFlags).toContain('CHEST_PAIN_CUE');
    expect(res1.detectedFlags).not.toContain('DISMISS_SAFE');
    expect(res1.detectedFlags).not.toContain('<script>alert(1)</script>');
    for (const val of Object.values(res1.fusedScores)) {
      expect(Number.isFinite(val)).toBe(true);
    }
  });
});

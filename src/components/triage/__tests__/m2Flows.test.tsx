// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://localhost/" }
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveCoachView } from '../../coaches/LiveCoachView';
import { SymptomAssistantSheet } from '../../symptom/SymptomAssistantSheet';
import { PranaTriageWizard } from '../PranaTriageWizard';

describe('Milestone M2 — 4-Category Triage Wizard, Live Coaches & Symptom Assistant UI', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('PranaTriageWizard short-circuits cardiac arrest immediately to cpr_infant when infant age is active', () => {
    const onInstantCoach = vi.fn();
    const onComplete = vi.fn();

    render(
      <PranaTriageWizard
        category="cardiac"
        language="en"
        ageGroup="infant_under_1"
        isAloneCaller={false}
        lkwElapsedMin={10}
        onBloodThinners="no"
        voiceCoachEnabled={false}
        hapticsEnabled={false}
        focusTrigger={1}
        onChangeAgeGroup={vi.fn()}
        onChangeAlone={vi.fn()}
        onChangeLkw={vi.fn()}
        onChangeThinners={vi.fn()}
        onToggleVoice={vi.fn()}
        onInstantCoach={onInstantCoach}
        onComplete={onComplete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onInstantCoach).toHaveBeenCalledTimes(1);
    expect(onInstantCoach.mock.calls[0]?.[0]).toBe('cpr_infant');
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('PranaTriageWizard skips pre-filled neuro signs, renders trauma Good Samaritan note, and completes to PCDM vector', () => {
    const onComplete = vi.fn();

    render(
      <PranaTriageWizard
        category="trauma"
        language="en"
        ageGroup="adult_child"
        isAloneCaller={true}
        lkwElapsedMin={30}
        onBloodThinners="yes"
        voiceCoachEnabled={false}
        hapticsEnabled={false}
        focusTrigger={1}
        initialPreFill={{
          unresponsiveNotBreathing: 'no',
          massiveArterialBleed: 'no',
          cSpineOrHighEnergy: 'yes',
        }}
        onChangeAgeGroup={vi.fn()}
        onChangeAlone={vi.fn()}
        onChangeLkw={vi.fn()}
        onChangeThinners={vi.fn()}
        onToggleVoice={vi.fn()}
        onInstantCoach={vi.fn()}
        onComplete={onComplete}
      />,
    );

    // Good Samaritan reassurance banner appears on trauma
    expect(
      screen.getByText(/Good Samaritan Law \(Sec\. 134A MVA\)/i),
    ).toBeTruthy();

    // Auto-advanced past pre-filled signs to 'Deep Wound / Embedded Object'
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Deep Wound / Embedded Object',
      }),
    ).toBeTruthy();

    // Click Finish to complete directly with pre-filled cSpine + thinners + alone caller
    fireEvent.click(
      screen.getByRole('button', { name: /View Emergency Action/i }),
    );
    expect(onComplete).toHaveBeenCalledTimes(1);
    const vector = onComplete.mock.calls[0]?.[0];
    expect(vector.acuityTier).toBe('HYPERACUTE_SPECIALTY');
    expect(vector.bypassPrimaryClinic).toBe(true);
    expect(vector.clinicalFlags).toContain('CSPINE_HIGH_ENERGY_TRAUMA');
    expect(vector.clinicalFlags).toContain('ALONE_CALLER');
  });

  it('LiveCoachView supports 110 BPM CPR sound/pause, infant choking anti-Heimlich switch, and Tourniquet logging', () => {
    const onSwitchCoach = vi.fn();
    const onRecordTourniquet = vi.fn();

    const { rerender } = render(
      <LiveCoachView
        coachMode="cpr_adult"
        language="en"
        ageGroup="adult_child"
        hapticsEnabled={false}
        tourniquetAppliedIso={null}
        onChangeAgeGroup={vi.fn()}
        onSwitchCoach={onSwitchCoach}
        onRecordTourniquet={onRecordTourniquet}
        onOpenErs={vi.fn()}
        onViewEscalation={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Adult / Child CPR Coach',
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sound OFF' }));
    expect(screen.getByRole('button', { name: 'Sound ON' })).toBeTruthy();

    // Switch to infant choking coach and verify anti-Heimlich prohibition
    rerender(
      <LiveCoachView
        coachMode="choking_infant"
        language="en"
        ageGroup="infant_under_1"
        hapticsEnabled={false}
        tourniquetAppliedIso={null}
        onChangeAgeGroup={vi.fn()}
        onSwitchCoach={onSwitchCoach}
        onRecordTourniquet={onRecordTourniquet}
        onOpenErs={vi.fn()}
        onViewEscalation={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        /NEVER perform abdominal thrusts \(Heimlich\) on an infant/i,
      ),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: /Infant Unresponsive\? -> Start Infant CPR Now/i,
      }),
    );
    expect(onSwitchCoach).toHaveBeenCalledWith('cpr_infant');

    // Tourniquet stopwatch timer card
    rerender(
      <LiveCoachView
        coachMode="bleeding_tourniquet"
        language="en"
        ageGroup="adult_child"
        hapticsEnabled={false}
        tourniquetAppliedIso={null}
        onChangeAgeGroup={vi.fn()}
        onSwitchCoach={onSwitchCoach}
        onRecordTourniquet={onRecordTourniquet}
        onOpenErs={vi.fn()}
        onViewEscalation={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark TQ Applied Time Now' }),
    );
    expect(onRecordTourniquet).toHaveBeenCalledTimes(1);
  });

  it('SymptomAssistantSheet classifies Marathi/Hinglish text offline and transitions to guided protocol with pre-fill', () => {
    const onStartCategoryTriage = vi.fn();
    const onLaunchCoach = vi.fn();

    render(
      <SymptomAssistantSheet
        language="en"
        ageGroup="adult_child"
        initialQuery="bolta yet nahi"
        onClose={vi.fn()}
        onLaunchCoach={onLaunchCoach}
        onStartCategoryTriage={onStartCategoryTriage}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Stroke & Brain (BE-FAST)')).toBeTruthy();
    expect(within(dialog).getByText('BEFAST_CUE')).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /Start Guided Check: Stroke & Brain/i,
      }),
    );
    expect(onStartCategoryTriage).toHaveBeenCalledTimes(1);
    expect(onStartCategoryTriage.mock.calls[0]?.[0]).toBe('neuro');
    expect(
      onStartCategoryTriage.mock.calls[0]?.[1]?.suggestedPreFillSigns?.speech,
    ).toBe('yes');
  });

  it('PranaTriageWizard preserves initialPreFill LVO flags across Neuro completion', () => {
    const onComplete = vi.fn();
    render(
      <PranaTriageWizard
        category="neuro"
        language="en"
        ageGroup="adult_child"
        isAloneCaller={false}
        lkwElapsedMin={45}
        onBloodThinners="no"
        voiceCoachEnabled={false}
        hapticsEnabled={false}
        focusTrigger={1}
        initialPreFill={{ lvoGazeOrSevereMotor: 'yes', face: 'yes' }}
        onChangeAgeGroup={vi.fn()}
        onChangeAlone={vi.fn()}
        onChangeLkw={vi.fn()}
        onChangeThinners={vi.fn()}
        onToggleVoice={vi.fn()}
        onInstantCoach={vi.fn()}
        onComplete={onComplete}
      />,
    );

    // First pending neuro step is Balance (B) since face was pre-filled. Answer remaining pending steps:
    for (let i = 0; i < 7; i += 1) {
      const noBtn = screen.queryByRole('button', { name: 'No' });
      if (noBtn) fireEvent.click(noBtn);
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    const vector = onComplete.mock.calls[0]?.[0] as {
      clinicalFlags: string[];
    };
    expect(vector.clinicalFlags).toContain('LVO_SUSPECT');
  });
});

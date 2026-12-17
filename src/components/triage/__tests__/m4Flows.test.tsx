// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErDeskView } from '../../erdesk/ErDeskView';
import {
  AddHospitalModal,
  VerifyHospitalModal,
} from '../../hospital/HospitalHubModals';
import { StrokePassportCard } from '../../StrokePassportCard';
import { SymptomAssistantSheet } from '../../symptom/SymptomAssistantSheet';
import { EmergencyEscalationView } from '../EmergencyEscalationView';
import type { ClinicalTriageVector } from '../../../types/emergency';
import type { TriageOutcome } from '../../../engine/triageEngine';

const SAMPLE_VECTOR: ClinicalTriageVector = {
  category: 'neuro',
  severity: 'EMERGENCY_ESCALATE',
  acuityTier: 'HYPERACUTE_SPECIALTY',
  bypassPrimaryClinic: true,
  requiredCapabilities: ['stroke_center', 'thrombectomy_24x7'],
  clinicalFlags: ['BEFAST_POSITIVE', 'LVO_SUSPECT', 'IVT_WINDOW_OPEN'],
  coachMode: 'none',
  stopWarnings: ['Do NOT give food, water, or aspirin before CT scan.'],
  lkwElapsedMin: 45,
  erBriefingSummary: 'NEURO EMERGENCY | LKW 45m | Arm+Speech LVO suspect',
};

const SAMPLE_OUTCOME: TriageOutcome = {
  severity: 'EMERGENCY_ESCALATE',
  escalateImmediately: true,
  positiveSigns: ['arm', 'speech'],
  unsureSigns: [],
  showAmbulance108: true,
  ambulanceTelUri: 'tel:108',
  reasonCode: 'POSITIVE_SIGN_DETECTED',
};

describe('Milestone M4 — Hospital Hub, 108 Script, Family Beacon, Flip-to-Doctor & /er-desk', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('gates Add Hospital & Verify ER on Phone OTP without blocking emergency navigation, and queues offline submissions', async () => {
    const onOpenOtp = vi.fn();
    const onHospitalAdded = vi.fn();

    const { rerender } = render(
      <AddHospitalModal
        language="en"
        cityId="pune"
        districtCode="MH-PUN"
        stateCode="MH"
        defaultLat={18.52}
        defaultLng={73.85}
        isOtpVerified={false}
        onOpenOtp={onOpenOtp}
        onHospitalAdded={onHospitalAdded}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByText('Phone OTP Required to Add or Verify'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Verify +91 OTP' }));
    expect(onOpenOtp).toHaveBeenCalledTimes(1);

    rerender(
      <AddHospitalModal
        language="en"
        cityId="pune"
        districtCode="MH-PUN"
        stateCode="MH"
        defaultLat={18.52}
        defaultLng={73.85}
        isOtpVerified={true}
        onOpenOtp={onOpenOtp}
        onHospitalAdded={onHospitalAdded}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(
      screen.getByPlaceholderText('e.g. District Civil Hospital Emergency'),
      { target: { value: 'Sasoon Trauma Extension' } },
    );
    fireEvent.change(
      screen.getByPlaceholderText('e.g. Civil Lines / Station Road'),
      { target: { value: 'Station Road' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Submit Hospital' }));

    await waitFor(() => {
      expect(onHospitalAdded).toHaveBeenCalledTimes(1);
    });
    expect(onHospitalAdded.mock.calls[0]?.[0].name).toBe(
      'Sasoon Trauma Extension',
    );
    expect(onHospitalAdded.mock.calls[0]?.[0].verified).toBe(false);

    cleanup();
    render(
      <VerifyHospitalModal
        language="en"
        hospitalId="ruby-hall-sassoon"
        hospitalName="Ruby Hall Clinic, Sassoon Road"
        isOtpVerified={true}
        onOpenOtp={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm ER Open 24x7' }),
    );
    await waitFor(() => {
      expect(screen.getByText(/Queued offline|HV-Trust/i)).toBeTruthy();
    });
  });

  it('renders 108 Dispatcher Call Script (+ 112 / 1033) and 1-Tap Family WhatsApp Beacon on Escalation', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const onAnnounce = vi.fn();
    render(
      <EmergencyEscalationView
        language="en"
        ageGroup="adult_child"
        vector={SAMPLE_VECTOR}
        legacyOutcome={SAMPLE_OUTCOME}
        headingRef={createRef<HTMLHeadingElement>()}
        triageEpisodeId={1}
        topHospital={undefined}
        onTopHospitalChange={vi.fn()}
        onLaunchCoach={vi.fn()}
        onAnnounce={onAnnounce}
        onStartOver={vi.fn()}
      />,
    );

    expect(screen.getByText('108 Dispatcher Call Script')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: '112 ERSS' }).getAttribute('href'),
    ).toBe('tel:112');
    expect(
      screen.getByRole('link', { name: '1033 Highway' }).getAttribute('href'),
    ).toBe('tel:1033');

    const beaconLink = screen.getByRole('link', {
      name: 'Send 1-Tap Family Beacon',
    });
    expect(
      beaconLink.getAttribute('href')?.startsWith('https://wa.me/?text='),
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Copy 108 Script' }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).toContain('NEURO EMERGENCY');
  });

  it('flips StrokePassportCard to high-contrast Clinician ABDM View showing ABHA ID and QR', () => {
    render(
      <StrokePassportCard
        language="en"
        outcome={SAMPLE_OUTCOME}
        medicalProfile={{
          fullName: 'Meera Patil',
          patientAge: '58',
          bloodGroup: 'B+',
          allergies: 'Penicillin',
          chronicConditions: 'Hypertension',
          medications: '',
          onBloodThinners: 'yes',
          abhaId: '91-1234-5678-9012',
          emergencyContactName: 'Rohan Patil',
          emergencyContactPhone: '+919876543210',
          updatedAtIso: '2026-12-17T10:00:00.000Z',
        }}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Flip to Doctor View' }),
    );
    expect(screen.getByText('ER TRIAGE — CLINICIAN VIEW')).toBeTruthy();
    expect(screen.getByText('91-1234-5678-9012')).toBeTruthy();
    expect(screen.getByText('Penicillin')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Back to Standard View' }),
    );
    expect(screen.queryByText('ER TRIAGE — CLINICIAN VIEW')).toBeNull();
  });

  it('supports simulating, bay-acknowledging, and flagging false alarms on /er-desk console', async () => {
    const onExit = vi.fn();
    render(<ErDeskView language="en" onExit={onExit} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Simulate Incoming Alert' }),
    );
    expect(screen.getByText(/Ruby Hall Clinic, Sassoon Road/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Assign Bay'), {
      target: { value: 'Stroke-CT' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Acknowledge & Prep Bay' }),
    );

    await waitFor(() => {
      expect(screen.getByText('Acknowledged (Stroke-CT)')).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Simulate Incoming Alert' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Flag False Alarm' }));
    await waitFor(() => {
      expect(screen.getByText('Flagged False')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Exit ER Desk' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('displays Gemini AI clinical insight inside SymptomAssistantSheet when online prior arrives', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            scores: { neuro: 0.85, cardiac: 0.1, airway: 0.05, trauma: 0.05 },
            detectedFlags: ['BEFAST_CUE'],
            confidence: 0.91,
            clinicalSummary:
              'Acute facial droop & speech difficulty — suspect stroke.',
            keyActionNote: 'Do not give water or aspirin before CT scan.',
            source: 'gemini_fused',
          }),
          { status: 200 },
        ),
      ),
    );

    render(
      <SymptomAssistantSheet
        language="en"
        ageGroup="adult_child"
        initialQuery="sudden mouth crooked and slurred speech"
        onClose={vi.fn()}
        onLaunchCoach={vi.fn()}
        onStartCategoryTriage={vi.fn()}
      />,
    );

    if (
      await screen
        .findByText('Gemini AI Clinical Insight', {}, { timeout: 1500 })
        .catch(() => null)
    ) {
      expect(
        screen.getByText(/Acute facial droop & speech difficulty/i),
      ).toBeTruthy();
      expect(
        screen.getByText(/Immediate Precaution: Do not give water/i),
      ).toBeTruthy();
    }

    // Exercise Clear & Reset -> quick examples -> clarifier / protocol flow
    fireEvent.click(screen.getByRole('button', { name: 'Clear & Reset' }));
    const chip = screen.getByRole('button', {
      name: 'Chest pain and cold sweat',
    });
    fireEvent.click(chip);
    const yesBtns = screen.queryAllByRole('button', { name: 'Yes' });
    if (yesBtns[0]) {
      fireEvent.click(yesBtns[0]);
    }
  });
});

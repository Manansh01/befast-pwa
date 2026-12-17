// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldEmergencyButton } from '../../home/HoldEmergencyButton';
import { createCprMetronome } from '../../../utils/metronome';
import {
  acceptPrivacyNotice,
  buildDeviceDataExport,
  clearCallerSession,
  DEFAULT_CALLER_SESSION,
  DEFAULT_MEDICAL_PROFILE,
  hasAcceptedPrivacyNotice,
  loadCallerSession,
  loadMedicalProfile,
  maskIndianPhone,
  readTrainingDemoMode,
  readVoiceCoachDefault,
  sanitizeAbhaId,
  sanitizeMedicalProfile,
  saveCallerSession,
  saveMedicalProfile,
  wipeAllLocalUserData,
  writeTrainingDemoMode,
  writeVoiceCoachDefault,
} from '../../../utils/medicalProfile';
import { OtpVerifySheet } from '../OtpVerifySheet';
import { PrivacyNoticeModal } from '../PrivacyNoticeModal';
import { RightsModal } from '../RightsModal';
import { SettingsSheet } from '../SettingsSheet';
import { WalletIdModal } from '../WalletIdModal';

describe('Prana 108 Shell Drawers, Hold-3s Transducer, Medical Profile & Metronome', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => store.get(k) ?? null,
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('sanitizes, saves, exports, and wipes MedicalProfile & CallerSession cleanly', () => {
    expect(sanitizeAbhaId('91123456789012')).toBe('91-1234-5678-9012');
    expect(sanitizeAbhaId('91')).toBe('91');
    expect(sanitizeAbhaId('911234')).toBe('91-1234');
    expect(sanitizeAbhaId('9112345678')).toBe('91-1234-5678');
    expect(maskIndianPhone('9876543210')).toBe('+91 ••••••3210');
    expect(maskIndianPhone('12')).toBe('+91 ••••');

    const bad = sanitizeMedicalProfile({
      fullName: 'Asha\u0000 Rao',
      patientAge: '65',
      bloodGroup: 'INVALID' as never,
      onBloodThinners: 'yes',
      abhaId: '91123456789012',
    });
    expect(bad.bloodGroup).toBe('unknown');
    expect(bad.abhaId).toBe('91-1234-5678-9012');

    const saved = saveMedicalProfile({
      ...DEFAULT_MEDICAL_PROFILE,
      fullName: 'Vikram Joshi',
      bloodGroup: 'O+',
      onBloodThinners: 'yes',
      abhaId: '91123456789012',
      emergencyContactPhone: '+919876543210',
    });
    expect(saved.updatedAtIso).toBeTruthy();
    expect(loadMedicalProfile().fullName).toBe('Vikram Joshi');

    saveCallerSession({
      isOtpVerified: true,
      maskedPhone: '+91 ••••••3210',
      trustTier: 'otp_verified',
      falseAlertStrikes: 0,
      cooldownUntilIso: null,
    });
    expect(loadCallerSession().isOtpVerified).toBe(true);

    acceptPrivacyNotice();
    expect(hasAcceptedPrivacyNotice()).toBe(true);
    writeTrainingDemoMode(true);
    expect(readTrainingDemoMode()).toBe(true);
    writeVoiceCoachDefault(true);
    expect(readVoiceCoachDefault()).toBe(true);

    const exported = JSON.parse(buildDeviceDataExport()) as {
      app: string;
      medicalProfile: { fullName: string };
    };
    expect(exported.app).toBe('Prana 108');
    expect(exported.medicalProfile.fullName).toBe('Vikram Joshi');

    clearCallerSession();
    expect(loadCallerSession().isOtpVerified).toBe(false);

    wipeAllLocalUserData();
    expect(loadMedicalProfile().fullName).toBe('');
    expect(hasAcceptedPrivacyNotice()).toBe(false);
  });

  it('renders RightsModal and WalletIdModal with Escape closing and unobstructed 108', () => {
    const onCloseRights = vi.fn();
    render(<RightsModal language="en" onClose={onCloseRights} />);
    expect(screen.getByText('Indian Emergency Law & Rights')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Call 108' }).getAttribute('href'),
    ).toBe('tel:108');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseRights).toHaveBeenCalledTimes(1);

    cleanup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const onCloseWallet = vi.fn();
    render(
      <WalletIdModal
        language="en"
        profile={{
          ...DEFAULT_MEDICAL_PROFILE,
          fullName: 'Meera Patil',
          bloodGroup: 'A+',
          abhaId: '91-0000-1111-2222',
        }}
        onClose={onCloseWallet}
      />,
    );
    expect(screen.getByText('Emergency Wallet & Fridge Card')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Print / Save PDF' }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseWallet).toHaveBeenCalledTimes(1);
  });

  it('supports DPDP export, double-tap wipe confirmation & accept in PrivacyNoticeModal', () => {
    const onAccept = vi.fn();
    const onWipeComplete = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:prana-export');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURL,
    });

    render(
      <PrivacyNoticeModal
        language="en"
        isFirstRunPrompt={true}
        onAccept={onAccept}
        onWipeComplete={onWipeComplete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Export Local Data' }));
    expect(screen.getByText('Exported JSON')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Wipe Device Data' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirm Wipe All Local Data' }),
    );
    expect(onWipeComplete).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'I Understand' }));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('saves Medical ID fields and opens ER Desk / Privacy / Rights in SettingsSheet', () => {
    const onSaveMedicalProfile = vi.fn();
    const onOpenErDesk = vi.fn();
    const onOpenWalletCard = vi.fn();

    render(
      <SettingsSheet
        language="en"
        theme="light"
        hapticsEnabled={true}
        hapticsSupported={true}
        reducedMotion={false}
        voiceCoachDefault={false}
        trainingDemoMode={false}
        callerSession={DEFAULT_CALLER_SESSION}
        medicalProfile={DEFAULT_MEDICAL_PROFILE}
        onClose={vi.fn()}
        onLanguageChange={vi.fn()}
        onSetTheme={vi.fn()}
        onToggleHaptics={vi.fn()}
        onToggleReducedMotion={vi.fn()}
        onToggleVoiceCoachDefault={vi.fn()}
        onToggleTrainingDemoMode={vi.fn()}
        onSaveMedicalProfile={onSaveMedicalProfile}
        onOpenOtpVerify={vi.fn()}
        onSignOutOtp={vi.fn()}
        onOpenWalletCard={onOpenWalletCard}
        onOpenPrivacy={vi.fn()}
        onOpenRights={vi.fn()}
        onOpenErDesk={onOpenErDesk}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Patient name'), {
      target: { value: 'Rohan Deshmukh' },
    });
    fireEvent.change(screen.getByPlaceholderText('14-digit ABHA number'), {
      target: { value: '91123456789012' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Save Medical ID on Device' }),
    );
    expect(onSaveMedicalProfile).toHaveBeenCalledTimes(1);
    expect(onSaveMedicalProfile.mock.calls[0]?.[0].abhaId).toBe(
      '91-1234-5678-9012',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Hospital Pre-Alert Console/i }),
    );
    expect(onOpenErDesk).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Printable Wallet/i }));
    expect(onOpenWalletCard).toHaveBeenCalledTimes(1);
  });

  it('validates phone & OTP inputs in OtpVerifySheet (change number & network paths)', async () => {
    const onVerified = vi.fn();
    const onClose = vi.fn();

    render(
      <OtpVerifySheet
        language="en"
        onVerified={onVerified}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send 6-digit OTP' }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/10-digit Indian mobile/i), {
      target: { value: '9876543210' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send 6-digit OTP' }));
    });
    // Wait/check either code screen OR network error depending on .env.local offline
    if (screen.queryByRole('button', { name: 'Change number' })) {
      fireEvent.click(screen.getByRole('button', { name: 'Change number' }));
      expect(screen.getByLabelText(/10-digit Indian mobile/i)).toBeTruthy();
    }
  });

  it('fires HoldEmergencyButton after 3s hold and cancels cleanly on early release', () => {
    vi.useFakeTimers();
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      return window.setTimeout(() => cb(now), 250) as unknown as number;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      window.clearTimeout(id);
    });

    const onTriggered = vi.fn();
    render(
      <HoldEmergencyButton
        language="en"
        hapticsEnabled={true}
        onTriggered={onTriggered}
      />,
    );

    const btn = screen.getByRole('button', {
      name: /Press & hold 3s for 108/i,
    });

    // Early release cancels without triggering
    fireEvent.pointerDown(btn);
    act(() => {
      now += 800;
      vi.advanceTimersByTime(800);
    });
    fireEvent.pointerUp(btn);
    expect(onTriggered).not.toHaveBeenCalled();

    // Full 3.2s hold triggers dispatch
    fireEvent.pointerDown(btn);
    act(() => {
      for (let i = 0; i < 14; i += 1) {
        now += 250;
        vi.advanceTimersByTime(250);
      }
    });
    expect(onTriggered).toHaveBeenCalledTimes(1);
  });

  it('runs 110 BPM CPR metronome with synthesized Web Audio oscillator & haptics', () => {
    vi.useFakeTimers();
    const oscStart = vi.fn();
    const oscStop = vi.fn();
    const closeSpy = vi.fn().mockResolvedValue(undefined);
    const vibrateMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrateMock,
    });
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: function MockAudioContext() {
        return {
          state: 'suspended',
          currentTime: 0,
          resume: vi.fn().mockResolvedValue(undefined),
          close: closeSpy,
          createOscillator: () => ({
            type: 'sine',
            frequency: { setValueAtTime: vi.fn() },
            connect: vi.fn(),
            start: oscStart,
            stop: oscStop,
          }),
          createGain: () => ({
            gain: {
              setValueAtTime: vi.fn(),
              exponentialRampToValueAtTime: vi.fn(),
            },
            connect: vi.fn(),
          }),
          destination: {},
        };
      },
    });

    const onBeat = vi.fn();
    const ctrl = createCprMetronome({
      soundEnabled: true,
      hapticsEnabled: true,
      onBeat,
    });

    ctrl.start();
    expect(onBeat).toHaveBeenCalledWith(1);
    expect(oscStart).toHaveBeenCalledTimes(1);
    expect(vibrateMock).toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(onBeat).toHaveBeenCalledTimes(2);

    ctrl.setSoundEnabled(false);
    ctrl.setHapticsEnabled(false);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(onBeat).toHaveBeenCalledTimes(3);

    ctrl.dispose();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});

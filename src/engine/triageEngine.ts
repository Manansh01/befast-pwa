import type {
  BefastAnswer,
  BefastDomain,
  BefastResponses,
} from '../types/stroke';

export const BEFAST_DOMAINS: readonly BefastDomain[] = [
  'balance',
  'eyes',
  'face',
  'arm',
  'speech',
];

export const BEFAST_ANSWERS: readonly BefastAnswer[] = [
  'no',
  'yes',
  'unsure',
  'unanswered',
];

export const DEFAULT_BEFAST_RESPONSES: BefastResponses = {
  balance: 'unanswered',
  eyes: 'unanswered',
  face: 'unanswered',
  arm: 'unanswered',
  speech: 'unanswered',
};

export interface TriageOutcome {
  severity: 'EMERGENCY_ESCALATE' | 'LOW_SUSPICION_MONITOR';
  escalateImmediately: boolean;
  positiveSigns: BefastDomain[];
  unsureSigns: BefastDomain[];
  showAmbulance108: true;
  ambulanceTelUri: 'tel:108';
  reasonCode:
    | 'POSITIVE_SIGN_DETECTED'
    | 'UNSURE_SIGN_CONSERVATIVE_ESCALATION'
    | 'NO_SIGNS_REPORTED';
}

export function evaluateBefast(responses: BefastResponses): TriageOutcome {
  const positiveSigns: BefastDomain[] = [];
  const unsureSigns: BefastDomain[] = [];

  for (const domain of BEFAST_DOMAINS) {
    const answer = responses[domain];
    if (answer === 'yes') {
      positiveSigns.push(domain);
    } else if (answer === 'unsure') {
      unsureSigns.push(domain);
    }
  }

  if (positiveSigns.length > 0) {
    return {
      severity: 'EMERGENCY_ESCALATE',
      escalateImmediately: true,
      positiveSigns,
      unsureSigns,
      showAmbulance108: true,
      ambulanceTelUri: 'tel:108',
      reasonCode: 'POSITIVE_SIGN_DETECTED',
    };
  }

  if (unsureSigns.length > 0) {
    return {
      severity: 'EMERGENCY_ESCALATE',
      escalateImmediately: true,
      positiveSigns,
      unsureSigns,
      showAmbulance108: true,
      ambulanceTelUri: 'tel:108',
      reasonCode: 'UNSURE_SIGN_CONSERVATIVE_ESCALATION',
    };
  }

  return {
    severity: 'LOW_SUSPICION_MONITOR',
    escalateImmediately: false,
    positiveSigns,
    unsureSigns,
    showAmbulance108: true,
    ambulanceTelUri: 'tel:108',
    reasonCode: 'NO_SIGNS_REPORTED',
  };
}

import { evaluateBefastCompat } from '../lib/pcdm';
import type { ClinicalTriageVector } from '../types/emergency';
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

  const vector: ClinicalTriageVector = evaluateBefastCompat(responses, null);
  const escalateImmediately = vector.severity === 'EMERGENCY_ESCALATE';

  if (
    positiveSigns.length > 0 ||
    vector.clinicalFlags.includes('BEFAST_POSITIVE')
  ) {
    return {
      severity: vector.severity,
      escalateImmediately,
      positiveSigns,
      unsureSigns,
      showAmbulance108: true,
      ambulanceTelUri: 'tel:108',
      reasonCode: 'POSITIVE_SIGN_DETECTED',
    };
  }

  if (
    unsureSigns.length > 0 ||
    vector.clinicalFlags.includes('BEFAST_UNSURE_ESCALATION')
  ) {
    return {
      severity: vector.severity,
      escalateImmediately,
      positiveSigns,
      unsureSigns,
      showAmbulance108: true,
      ambulanceTelUri: 'tel:108',
      reasonCode: 'UNSURE_SIGN_CONSERVATIVE_ESCALATION',
    };
  }

  return {
    severity: vector.severity,
    escalateImmediately,
    positiveSigns,
    unsureSigns,
    showAmbulance108: true,
    ambulanceTelUri: 'tel:108',
    reasonCode: 'NO_SIGNS_REPORTED',
  };
}

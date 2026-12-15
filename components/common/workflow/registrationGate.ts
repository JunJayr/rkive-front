/**
 * Academic Registration approval gate shared by the student dashboard,
 * sidebar navigation, defense hub, and Panel Nomination page.
 *
 * Panel Nomination requires an Adviser-approved Academic Registration.
 * The explicit legacy exemption flag (grandfathered pre-existing accounts)
 * also satisfies the gate; a merely submitted (pending) or rejected
 * registration never does. The backend enforces the same rule.
 */

export type RegistrationGateState = 'not_registered' | 'pending' | 'rejected' | 'approved';

export interface RegistrationGateLike {
  status?: string | null;
  legacy_exempt?: boolean | null;
  reason?: string | null;
}

export interface RegistrationGateInfo {
  state: RegistrationGateState;
  isApproved: boolean;
  label: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  /** Adviser decision reason, when the registration was returned. */
  reason: string;
}

export function getRegistrationGate(registration?: RegistrationGateLike | null): RegistrationGateInfo {
  if (registration?.legacy_exempt || registration?.status === 'approved') {
    return {
      state: 'approved',
      isApproved: true,
      label: 'Approved',
      message: 'Your Academic Registration has been approved. You may now proceed with Panel Nomination.',
      tone: 'success',
      reason: '',
    };
  }
  if (registration?.status === 'submitted') {
    return {
      state: 'pending',
      isApproved: false,
      label: 'Pending adviser approval',
      message:
        'Your Academic Registration is currently awaiting approval from your assigned Adviser. '
        + 'You can proceed to Panel Nomination once your registration has been approved.',
      tone: 'warning',
      reason: '',
    };
  }
  if (registration?.status === 'rejected' || registration?.status === 'revision_required') {
    const reason = (registration.reason || '').trim();
    return {
      state: 'rejected',
      isApproved: false,
      label: 'Rejected',
      message:
        'Your Academic Registration was rejected by your Adviser. Please review the feedback, '
        + 'make the necessary corrections, and resubmit your registration.',
      tone: 'error',
      reason,
    };
  }
  return {
    state: 'not_registered',
    isApproved: false,
    label: 'Not registered',
    message: 'Please complete your Academic Registration and obtain your Adviser\'s approval before proceeding to Panel Nomination.',
    tone: 'warning',
    reason: '',
  };
}

import type { CaseCategory, CaseQueue, CaseStatus } from './types';

export interface ComplaintRoute {
  ownerQueue: CaseQueue;
  jurisdiction: string;
  recipientLabel: string;
  privacyNotice: string;
}

export function routeComplaintCategory(category: CaseCategory): ComplaintRoute {
  switch (category) {
    case 'revenue':
      return {
        ownerQueue: 'revenue_queue',
        jurisdiction: 'District Revenue Office (Internal Queue)',
        recipientLabel: 'Revenue Queue · Internal Review',
        privacyNotice:
          'Visible only to assigned Revenue Queue case workers. Your employer, transporter, and supplier cannot view this narrative.',
      };
    case 'stoppage':
    case 'violence':
      return {
        ownerQueue: 'sp_review_queue',
        jurisdiction: 'Proposed SP Review Queue (Internal Queue)',
        recipientLabel: 'Proposed SP Review Queue · Internal Review',
        privacyNotice:
          'Visible only to assigned SP Review Queue staff. This is a logged ticket, not an emergency dispatch. Call local emergency services if in immediate danger.',
      };
    case 'rto':
    case 'unclear':
    default:
      return {
        ownerQueue: 'manual_triage',
        jurisdiction: 'Manual Triage Queue (Pending Sign-off)',
        recipientLabel: 'Manual Triage · Case Coordinator',
        privacyNotice:
          'RTO/unclear routing is held in Manual Triage until district liaison sign-off. Visible only to assigned case staff.',
      };
  }
}

const ALLOWED_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  received: ['assigned', 'in_review', 'resolved'],
  assigned: ['in_review', 'resolved'],
  in_review: ['assigned', 'resolved'],
  resolved: ['in_review'], // reopen with reason
};

export function canTransitionCaseStatus(from: CaseStatus, to: CaseStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

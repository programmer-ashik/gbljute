import type { IconName } from '@/components/ui/Icon';
import type { Quotation, QuotationItem, QuotationProof, QuotationStatus, QuoteVersion, SampleStatus } from '@/types';

/** Mirrors the server rules in gbljute_backend/src/utils/quotation-workflow.ts. The server has the final say. */

export const STATUS_LABEL: Record<QuotationStatus, string> = {
  draft: 'Draft',
  new: 'New',
  'in-review': 'In review',
  quoted: 'Quoted',
  negotiating: 'Negotiating',
  accepted: 'Accepted',
  sample: 'Sample',
  order: 'Order',
  declined: 'Declined',
  expired: 'Expired',
};

/** The main road a quotation travels, shown as a stepper. */
export const PIPELINE: QuotationStatus[] = ['new', 'in-review', 'quoted', 'negotiating', 'accepted', 'sample', 'order'];

/** Filters on the list, in working order. */
export const STAGE_FILTERS: QuotationStatus[] = [...PIPELINE, 'declined', 'expired', 'draft'];

/** Names used before the workflow existed, still found in old links. */
const LEGACY: Record<string, QuotationStatus> = {
  pending: 'new',
  reviewed: 'in-review',
  sent: 'quoted',
  approved: 'accepted',
  rejected: 'declined',
};

export const normalizeStatus = (value: string | null | undefined): QuotationStatus | '' => {
  if (!value) return '';
  if (value in STATUS_LABEL) return value as QuotationStatus;
  return LEGACY[value] ?? '';
};

const STAFF_MOVES: Record<QuotationStatus, QuotationStatus[]> = {
  draft: ['new', 'declined'],
  new: ['in-review', 'declined'],
  'in-review': ['new', 'declined'],
  quoted: ['accepted', 'declined', 'expired'],
  negotiating: ['accepted', 'declined', 'expired'],
  accepted: ['negotiating', 'sample', 'order', 'declined'],
  sample: ['accepted', 'order', 'declined'],
  order: [],
  declined: ['in-review'],
  expired: ['in-review'],
};

export interface StatusMove {
  to: QuotationStatus;
  label: string;
  icon: IconName;
  danger?: boolean;
  /** Shown in the confirmation dialog. */
  explain: string;
  /** Why the move cannot be made now; the move is shown but disabled. */
  blocked?: string;
}

const MOVE_COPY = (from: QuotationStatus, to: QuotationStatus): Omit<StatusMove, 'to' | 'blocked'> => {
  switch (to) {
    case 'in-review':
      return from === 'new'
        ? { label: 'Start review', icon: 'clipboard', explain: 'Marks the request as being worked on.' }
        : { label: 'Reopen', icon: 'refresh', explain: 'Opens the request again so you can send a new quote.' };
    case 'new':
      return { label: from === 'draft' ? 'Submit as new' : 'Back to new', icon: 'inbox', explain: 'Puts the request back in the new queue.' };
    case 'accepted':
      return from === 'sample'
        ? { label: 'Back to accepted', icon: 'checkCircle', explain: 'Leaves the sample stage. The accepted quote stays as it is.' }
        : {
            label: 'Mark as accepted',
            icon: 'checkCircle',
            explain: 'Use this when the buyer accepted the latest quote outside the website, for example by email. Prices are locked after this.',
          };
    case 'negotiating':
      return {
        label: 'Reopen negotiation',
        icon: 'refresh',
        explain: 'Clears the acceptance and unlocks prices, so you can send a new quote.',
      };
    case 'sample':
      return { label: 'Move to samples', icon: 'package', explain: 'Shows that samples are being prepared before the order.' };
    case 'order':
      return {
        label: 'Mark as order',
        icon: 'truck',
        explain: 'Send the proforma invoice to the buyer yourself first. This is the last step and cannot be undone here.',
      };
    case 'expired':
      return { label: 'Mark as expired', icon: 'calendar', explain: 'The buyer can no longer accept the current quote.', danger: true };
    case 'declined':
      return { label: 'Decline', icon: 'x', explain: 'Closes the request. You can reopen it later.', danger: true };
    default:
      return { label: STATUS_LABEL[to], icon: 'clipboard', explain: '' };
  }
};

export const latestVersion = (quotation: Pick<Quotation, 'versions'>): QuoteVersion | undefined =>
  (quotation.versions ?? []).reduce<QuoteVersion | undefined>((best, item) => (!best || item.number > best.number ? item : best), undefined);

export const lineName = (quotation: Quotation, lineId: string) => {
  const item = quotation.items.find((line) => line.lineId === lineId);
  return item ? item.name : 'Removed line';
};

/** Lines whose design the buyer must approve before production. */
export const needsProof = (item: QuotationItem) =>
  Boolean(item.lineId) &&
  ((item.customizedModules ?? []).some((key) => key !== 'proposal') || item.variant?.customization === 'branded');

export const latestProofByLine = (proofs: QuotationProof[] = []) => {
  const latest = new Map<string, QuotationProof>();
  for (const proof of proofs) {
    const current = latest.get(proof.lineId);
    if (!current || proof.version > current.version) latest.set(proof.lineId, proof);
  }
  return latest;
};

export const linesAwaitingApproval = (quotation: Quotation) => {
  const latest = latestProofByLine(quotation.proofs);
  return quotation.items.filter((item) => needsProof(item) && latest.get(item.lineId!)?.status !== 'approved');
};

export function allowedMoves(quotation: Quotation): StatusMove[] {
  const from = quotation.status;
  const latest = latestVersion(quotation);
  return (STAFF_MOVES[from] ?? []).map((to) => {
    const move: StatusMove = { to, ...MOVE_COPY(from, to) };
    if (to === 'accepted' && from !== 'sample' && !(latest?.by === 'staff' && latest.status === 'open')) {
      move.blocked = 'The latest version is not an open quote from you.';
    }
    if (to === 'order') {
      const waiting = linesAwaitingApproval(quotation);
      if (waiting.length) move.blocked = `Design not approved yet: ${waiting.map((item) => item.name).join(', ')}`;
    }
    return move;
  });
}

/** Quotations in these statuses can get a new quote. */
export const canSendQuote = (status: QuotationStatus) =>
  status === 'new' || status === 'in-review' || status === 'quoted' || status === 'negotiating' || status === 'expired';

/** Prices are locked once the buyer accepted. */
export const isLocked = (status: QuotationStatus) => status === 'accepted' || status === 'sample' || status === 'order';

export const SAMPLE_LABEL: Record<SampleStatus, string> = {
  requested: 'Requested',
  quoted: 'Cost sent',
  confirmed: 'Confirmed by buyer',
  sent: 'Sent',
  received: 'Received',
  cancelled: 'Cancelled',
};

const ACTIVITY_LABEL: Record<string, string> = {
  created: 'Request saved',
  submitted: 'Request sent by the buyer',
  quoted: 'Quote sent',
  countered: 'Buyer sent a counter-offer',
  accepted: 'Buyer accepted',
  declined: 'Buyer declined',
  expired: 'Quote expired',
  proof: 'Design proof uploaded',
  'proof-approved': 'Buyer approved the design',
  'proof-changes': 'Buyer asked for design changes',
  'sample-requested': 'Buyer asked for samples',
  'sample-quote': 'Sample cost sent',
  'sample-confirm': 'Buyer confirmed the samples',
  'sample-send': 'Samples sent',
  'sample-feedback': 'Buyer gave sample feedback',
  'sample-cancel': 'Sample request cancelled',
};

export const activityLabel = (type: string) => {
  if (type.startsWith('status:')) {
    const status = type.slice(7) as QuotationStatus;
    return `Status set to ${(STATUS_LABEL[status] ?? status).toLowerCase()}`;
  }
  return ACTIVITY_LABEL[type] ?? type.replace(/[-_]+/g, ' ');
};

export const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const isHttps = (url?: string) => Boolean(url && /^https:\/\//i.test(url));

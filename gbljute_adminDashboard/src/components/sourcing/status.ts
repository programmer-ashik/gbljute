import type { PriceRequestStatus } from '@/types';

export const PRICE_REQUEST_STATUS: Record<PriceRequestStatus, { label: string; tone: 'neutral' | 'info' | 'success' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'info' },
  closed: { label: 'Closed', tone: 'success' },
};

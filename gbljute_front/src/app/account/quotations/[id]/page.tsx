import type { Metadata } from 'next';
import { AccountQuotationPage } from '@/views/AccountQuotationPage';

/** A buyer's own quotation: private, never indexed. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountQuotationPage id={id} />;
}

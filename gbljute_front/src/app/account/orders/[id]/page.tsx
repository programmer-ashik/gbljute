import type { Metadata } from 'next';
import { AccountOrderPage } from '@/views/AccountOrderPage';

export const metadata: Metadata = { title: 'Order tracking', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountOrderPage id={id} />;
}

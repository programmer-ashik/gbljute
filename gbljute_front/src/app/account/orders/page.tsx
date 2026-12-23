import type { Metadata } from 'next';
import { AccountOrdersPage } from '@/views/AccountOrdersPage';

export const metadata: Metadata = { title: 'My orders', robots: { index: false, follow: false } };

export default function Page() {
  return <AccountOrdersPage />;
}

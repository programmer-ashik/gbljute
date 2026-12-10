import type { Metadata } from 'next';
import { OrderConfirmationPage } from '@/views/OrderConfirmationPage';

export const metadata: Metadata = {
  title: 'Order confirmed',
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderConfirmationPage orderId={id} />;
}

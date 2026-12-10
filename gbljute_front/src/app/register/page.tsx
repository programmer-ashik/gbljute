import type { Metadata } from 'next';
import { RegisterPage } from '@/views/RegisterPage';

export const metadata: Metadata = {
  title: 'Create account',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <RegisterPage />;
}

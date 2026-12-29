import type { Metadata } from 'next';
import { VerifyEmail } from '@/components/account/auth-forms';

export const metadata: Metadata = { title: 'Confirm your email', robots: { index: false } };

export default function VerifyEmailPage() {
  return <VerifyEmail />;
}

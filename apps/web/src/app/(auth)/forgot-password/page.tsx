import type { Metadata } from 'next';
import { EmailRequestForm } from '@/components/account/auth-forms';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <EmailRequestForm
      title="Forgot your password?"
      intro="Enter your email address and we will send you a link to choose a new one."
      endpoint="/auth/forgot-password"
      action="Send reset link"
    />
  );
}

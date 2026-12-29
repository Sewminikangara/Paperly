import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { RegisterForm } from '@/components/account/auth-forms';
import { getPublicSettings, getViewer } from '@/lib/session';

export const metadata: Metadata = { title: 'Create an account' };

export default async function RegisterPage() {
  if (await getViewer()) redirect('/dashboard');
  const { registrationEnabled } = await getPublicSettings();
  if (!registrationEnabled)
    return (
      <div className="space-y-4">
        <h1 className="text-title font-bold">Registration is closed</h1>
        <p className="text-muted">
          New accounts cannot be created at the moment. You can still browse papers.
        </p>
      </div>
    );
  return <RegisterForm />;
}

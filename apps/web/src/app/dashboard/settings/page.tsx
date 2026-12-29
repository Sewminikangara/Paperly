import type { SessionInfo } from '@paperly/shared';
import type { Metadata } from 'next';
import { ChangePasswordForm, SessionList } from '@/components/account/account-forms';
import { PageHeader } from '@/components/ui/card';
import { getData } from '@/lib/api-server';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Account settings' };

export default async function AccountSettingsPage() {
  await requireUser('/dashboard/settings');
  const sessions = await getData<SessionInfo[]>('/auth/sessions');
  return (
    <>
      <PageHeader title="Account settings" />
      <h2 className="pb-4 text-xl font-semibold tracking-tight">Password</h2>
      <ChangePasswordForm />
      <h2 className="pt-12 pb-4 text-xl font-semibold tracking-tight">Signed-in devices</h2>
      <SessionList sessions={sessions} />
    </>
  );
}

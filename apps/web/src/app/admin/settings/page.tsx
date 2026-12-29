import type { Settings } from '@paperly/shared';
import type { Metadata } from 'next';
import { SettingsForm } from '@/components/admin/settings-form';
import { PageHeader } from '@/components/ui/card';
import { getData } from '@/lib/api-server';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'System settings' };

export default async function SettingsPage() {
  await requireStaff('settings.manage');
  return (
    <>
      <PageHeader title="System settings" />
      <SettingsForm settings={await getData<Settings>('/admin/settings')} />
    </>
  );
}

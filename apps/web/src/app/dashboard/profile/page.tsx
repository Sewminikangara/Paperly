import type { Grade, Profile } from '@paperly/shared';
import type { Metadata } from 'next';
import { ProfileForm } from '@/components/account/account-forms';
import { PageHeader } from '@/components/ui/card';
import { getData } from '@/lib/api-server';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'My profile' };

export default async function ProfilePage() {
  await requireUser('/dashboard/profile');
  const [profile, grades] = await Promise.all([
    getData<Profile>('/users/me'),
    getData<Grade[]>('/grades'),
  ]);
  return (
    <>
      <PageHeader title="My profile" />
      <ProfileForm profile={profile} grades={grades} />
    </>
  );
}

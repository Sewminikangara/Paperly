import 'server-only';
import type { CurrentUser, PermissionKey, PublicSettings, SessionState } from '@paperly/shared';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getData } from './api-server';

const loadSession = cache(() => getData<SessionState>('/auth/session'));

/** For page chrome: an unreachable API must not take the whole layout down with it. */
export async function getViewer(): Promise<CurrentUser | null> {
  try {
    return (await loadSession()).user;
  } catch {
    return null;
  }
}

/** Redirects guests to sign in. The API enforces access again on every request. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const { user } = await loadSession();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}

export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  try {
    return await getData<PublicSettings>('/settings/public');
  } catch {
    return { registrationEnabled: true, announcement: '' };
  }
});

export const getNonce = async () => (await headers()).get('x-nonce') ?? undefined;

export const allows = (user: CurrentUser | null, ...anyOf: PermissionKey[]) =>
  anyOf.some((permission) => user?.permissions.includes(permission));

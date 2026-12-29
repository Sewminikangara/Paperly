import 'server-only';
import type { CurrentUser, PermissionKey } from '@paperly/shared';
import { notFound } from 'next/navigation';
import { allows, requireUser } from './session';

/** Answers "not found" to signed-in users without access, so the admin area is not advertised. */
export async function requireStaff(...anyOf: PermissionKey[]): Promise<CurrentUser> {
  const user = await requireUser('/admin');
  if (anyOf.length ? !allows(user, ...anyOf) : user.permissions.length === 0) notFound();
  return user;
}

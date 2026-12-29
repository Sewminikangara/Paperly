import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInForm } from '@/components/account/auth-forms';
import { safeNext, type SearchParams } from '@/lib/params';
import { getViewer } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return <SignInForm next={next} />;
}

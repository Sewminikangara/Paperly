import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SectionFrame } from '@/components/site/section-frame';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s | Paperly' },
  robots: { index: false },
};

const ITEMS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/dashboard/bookmarks', label: 'My bookmarks' },
  { href: '/dashboard/recent', label: 'Recently viewed' },
  { href: '/dashboard/downloads', label: 'Download history' },
  { href: '/dashboard/profile', label: 'My profile' },
  { href: '/dashboard/settings', label: 'Account settings' },
];

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser('/dashboard');
  return (
    <SectionFrame label="Dashboard" items={ITEMS}>
      {children}
    </SectionFrame>
  );
}

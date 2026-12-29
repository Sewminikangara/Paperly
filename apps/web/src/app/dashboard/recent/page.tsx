import type { Metadata } from 'next';
import { ActivityPage } from '@/components/account/activity-page';
import type { SearchParams } from '@/lib/params';

export const metadata: Metadata = { title: 'Recently viewed' };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return <ActivityPage kind="recent" searchParams={searchParams} />;
}

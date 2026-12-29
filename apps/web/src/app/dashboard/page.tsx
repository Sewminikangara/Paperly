import type { ActivityItem } from '@paperly/shared';
import Link from 'next/link';
import { ActivityList } from '@/components/account/activity-list';
import { SearchBox } from '@/components/papers/search-box';
import { PageHeader } from '@/components/ui/card';
import { getPage } from '@/lib/api-server';
import { requireUser } from '@/lib/session';

export default async function DashboardPage() {
  const user = await requireUser('/dashboard');
  const [views, bookmarks] = await Promise.all([
    getPage<ActivityItem>('/views', { pageSize: 3 }),
    getPage<ActivityItem>('/bookmarks', { pageSize: 3 }),
  ]);
  const sections = [
    {
      title: 'Pick up where you left off',
      verb: 'Viewed',
      page: views,
      href: '/dashboard/recent',
      empty: 'Papers you open will appear here.',
    },
    {
      title: 'Bookmarks',
      verb: 'Saved',
      page: bookmarks,
      href: '/dashboard/bookmarks',
      empty: 'Papers you bookmark will appear here.',
    },
  ] as const;
  return (
    <>
      <PageHeader title={`Hello, ${user.displayName}`} />
      <SearchBox />
      {sections.map(({ title, verb, page, href, empty }) => (
        <section key={href} className="pt-10">
          <div className="flex items-baseline justify-between gap-4 pb-4">
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            {page.meta.total > page.data.length && (
              <Link href={href} className="link text-sm">
                See all {page.meta.total}
              </Link>
            )}
          </div>
          {page.data.length ? (
            <ActivityList items={page.data} verb={verb} />
          ) : (
            <p className="text-muted">{empty}</p>
          )}
        </section>
      ))}
    </>
  );
}

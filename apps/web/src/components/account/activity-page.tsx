import { type ActivityItem, paginationSchema } from '@paperly/shared';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { readParams, type SearchParams } from '@/lib/params';
import { requireUser } from '@/lib/session';
import { ActivityList } from './activity-list';

const PAGES = {
  bookmarks: {
    title: 'My bookmarks',
    verb: 'Saved',
    api: '/bookmarks',
    empty: 'No bookmarks yet',
    hint: 'Use the bookmark button on a paper to keep it here.',
  },
  recent: {
    title: 'Recently viewed',
    verb: 'Viewed',
    api: '/views',
    empty: 'Nothing viewed yet',
    hint: 'Papers you open are listed here so you can return to them.',
  },
  downloads: {
    title: 'Download history',
    verb: 'Downloaded',
    api: '/downloads',
    empty: 'No downloads yet',
    hint: 'Papers and marking schemes you download are listed here.',
  },
} as const;

export async function ActivityPage({
  kind,
  searchParams,
}: {
  kind: keyof typeof PAGES;
  searchParams: SearchParams;
}) {
  const { title, verb, api, empty, hint } = PAGES[kind];
  const path = `/dashboard/${kind}`;
  await requireUser(path);
  const { data, meta } = await getPage<ActivityItem>(
    api,
    await readParams(paginationSchema, searchParams),
  );
  return (
    <>
      <PageHeader title={title} />
      {data.length ? (
        <ActivityList items={data} verb={verb} removable={kind === 'bookmarks'} />
      ) : (
        <EmptyState title={empty} action={<ButtonLink href="/papers">Browse papers</ButtonLink>}>
          {hint}
        </EmptyState>
      )}
      <Pagination meta={meta} path={path} />
    </>
  );
}

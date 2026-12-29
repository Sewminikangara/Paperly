import { paperQuerySchema } from '@paperly/shared';
import type { Metadata } from 'next';
import { PaperBrowser } from '@/components/papers/paper-browser';
import { SearchBox } from '@/components/papers/search-box';
import { PageHeader } from '@/components/ui/card';
import { readParams, type SearchParams } from '@/lib/params';

export const metadata: Metadata = { title: 'Search', robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await readParams(paperQuerySchema, searchParams);
  if (!query.q)
    return (
      <div className="page max-w-3xl py-10">
        <PageHeader title="Search papers">
          Search by title, subject, examination, year or paper code.
        </PageHeader>
        <SearchBox />
      </div>
    );
  return (
    <div className="page py-10">
      <PageHeader title={`Results for “${query.q}”`} />
      <PaperBrowser query={query} path="/search" />
    </div>
  );
}

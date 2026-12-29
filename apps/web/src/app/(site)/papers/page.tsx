import { paperQuerySchema } from '@paperly/shared';
import type { Metadata } from 'next';
import { PaperBrowser } from '@/components/papers/paper-browser';
import { PageHeader } from '@/components/ui/card';
import { readParams, type SearchParams } from '@/lib/params';

export const metadata: Metadata = { title: 'Browse papers' };

export default async function PapersPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await readParams(paperQuerySchema, searchParams);
  return (
    <div className="page py-10">
      <PageHeader title="Browse papers">
        Narrow the collection by subject, grade, examination or year.
      </PageHeader>
      <PaperBrowser query={query} path="/papers" />
    </div>
  );
}

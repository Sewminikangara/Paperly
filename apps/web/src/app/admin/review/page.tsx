import { type AdminPaperSummary, paginationSchema } from '@paperly/shared';
import type { Metadata } from 'next';
import { PaperTable } from '@/components/admin/paper-table';
import { PageHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { readParams, type SearchParams } from '@/lib/params';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Content review' };

export default async function ReviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff('papers.review');
  const { data, meta } = await getPage<AdminPaperSummary>('/admin/papers', {
    ...(await readParams(paginationSchema, searchParams)),
    reviewStatus: 'pending',
  });
  return (
    <>
      <PageHeader title="Content review">
        Open a paper to check its file and details, then approve it or ask for changes.
      </PageHeader>
      {data.length ? (
        <PaperTable papers={data} />
      ) : (
        <EmptyState title="Nothing to review">Submitted papers wait here.</EmptyState>
      )}
      <Pagination meta={meta} path="/admin/review" />
    </>
  );
}

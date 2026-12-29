import {
  adminPaperQuerySchema,
  type AdminPaperSummary,
  PUBLICATION_STATUSES,
  REVIEW_STATUSES,
} from '@paperly/shared';
import type { Metadata } from 'next';
import Form from 'next/form';
import { PaperTable } from '@/components/admin/paper-table';
import { Button, ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { sentence } from '@/lib/format';
import { readParams, type SearchParams } from '@/lib/params';
import { allows } from '@/lib/session';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Papers' };

export default async function AdminPapersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireStaff('papers.manage', 'papers.review');
  const query = await readParams(adminPaperQuerySchema, searchParams);
  const { data, meta } = await getPage<AdminPaperSummary>('/admin/papers', query);
  return (
    <>
      <PageHeader
        title="Papers"
        action={
          allows(user, 'papers.manage') && (
            <ButtonLink href="/admin/papers/new">Add paper</ButtonLink>
          )
        }
      />
      <Form
        action="/admin/papers"
        key={JSON.stringify(query)}
        className="grid items-end gap-3 pb-5 sm:grid-cols-[1fr_auto_auto_auto]"
      >
        <Input label="Keywords" name="q" type="search" defaultValue={query.q} />
        <Select label="Status" name="status" defaultValue={query.status ?? ''}>
          <option value="">Any</option>
          {PUBLICATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {sentence(value)}
            </option>
          ))}
        </Select>
        <Select label="Review" name="reviewStatus" defaultValue={query.reviewStatus ?? ''}>
          <option value="">Any</option>
          {REVIEW_STATUSES.map((value) => (
            <option key={value} value={value}>
              {sentence(value)}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </Form>
      {data.length ? (
        <PaperTable papers={data} />
      ) : (
        <EmptyState title="No papers here">Add a paper or change the filters.</EmptyState>
      )}
      <Pagination
        meta={meta}
        path="/admin/papers"
        params={{ ...query, page: undefined, pageSize: undefined }}
      />
    </>
  );
}

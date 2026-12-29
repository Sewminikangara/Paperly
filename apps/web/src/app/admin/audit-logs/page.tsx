import { type AuditLogEntry, auditQuerySchema } from '@paperly/shared';
import type { Metadata } from 'next';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { PageHeader, Table } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Input } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { formatDateTime } from '@/lib/format';
import { readParams, type SearchParams } from '@/lib/params';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Audit logs' };

export default async function AuditLogsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff('audit.read');
  const query = await readParams(auditQuerySchema, searchParams);
  const { data, meta } = await getPage<AuditLogEntry>('/admin/audit-logs', query);
  return (
    <>
      <PageHeader title="Audit logs">Entries cannot be edited or removed.</PageHeader>
      <Form action="/admin/audit-logs" className="flex items-end gap-3 pb-5">
        <Input
          label="Action"
          name="action"
          placeholder="paper.published"
          defaultValue={query.action}
        />
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </Form>
      {data.length ? (
        <Table label="Audit logs" head={['Time', 'Action', 'By', 'Details', 'IP address']}>
          {data.map((entry) => (
            <tr key={entry.id}>
              <td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
              <td className="font-semibold">{entry.action}</td>
              <td>{entry.actor?.email ?? 'System or guest'}</td>
              <td className="max-w-80 text-muted">
                <p className="break-all">
                  {entry.entityType} {entry.entityId}
                </p>
                <p className="break-words">
                  {Object.entries(entry.metadata)
                    .map(([key, value]) => `${key}: ${String(value)}`)
                    .join(', ')}
                </p>
              </td>
              <td>{entry.ip}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title="No entries">Clear the filter to see everything.</EmptyState>
      )}
      <Pagination
        meta={meta}
        path="/admin/audit-logs"
        params={{ ...query, page: undefined, pageSize: undefined }}
      />
    </>
  );
}

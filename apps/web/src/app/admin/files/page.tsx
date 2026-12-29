import { type AdminFile, formatBytes, paginationSchema } from '@paperly/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader, Table } from '@/components/ui/card';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { formatDate, sentence } from '@/lib/format';
import { readParams, type SearchParams } from '@/lib/params';
import { requireStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Files' };

export default async function FilesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff('files.read');
  const { data, meta } = await getPage<AdminFile>(
    '/admin/files',
    await readParams(paginationSchema, searchParams),
  );
  return (
    <>
      <PageHeader title="Files">
        Every stored PDF. Open a paper to replace or remove its files.
      </PageHeader>
      {data.length ? (
        <Table label="Files" head={['File', 'Paper', 'Kind', 'Size', 'Malware scan', 'Added']}>
          {data.map((file) => (
            <tr key={file.id}>
              <td className="max-w-56 break-words">{file.originalName}</td>
              <td>
                <Link href={`/admin/papers/${file.paper.id}`} className="link">
                  {file.paper.title}
                </Link>
              </td>
              <td>{sentence(file.kind)}</td>
              <td className="whitespace-nowrap tabular-nums">{formatBytes(file.size)}</td>
              <td>
                <Badge tone={file.scanStatus === 'clean' ? 'success' : 'warning'}>
                  {sentence(file.scanStatus)}
                </Badge>
              </td>
              <td className="whitespace-nowrap">
                {formatDate(file.createdAt)}
                {file.uploadedBy && <p className="text-muted">{file.uploadedBy}</p>}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <EmptyState title="No files yet">Upload a PDF from a paper’s page.</EmptyState>
      )}
      <Pagination meta={meta} path="/admin/files" />
    </>
  );
}

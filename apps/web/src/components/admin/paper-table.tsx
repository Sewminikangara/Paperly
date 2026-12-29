import type { AdminPaperSummary } from '@paperly/shared';
import Link from 'next/link';
import { Table } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { StatusBadges } from './status-badges';

export function PaperTable({ papers }: { papers: AdminPaperSummary[] }) {
  return (
    <Table
      label="Papers"
      head={['Paper', 'Subject and grade', 'Year', 'Status', 'Uploader', 'Updated']}
    >
      {papers.map((paper) => (
        <tr key={paper.id}>
          <td className="min-w-56">
            <Link href={`/admin/papers/${paper.id}`} className="link">
              {paper.title}
            </Link>
            {paper.paperCode && <p className="text-muted">{paper.paperCode}</p>}
          </td>
          <td>
            {paper.subject.name}
            <p className="text-muted">{paper.grade.name}</p>
          </td>
          <td className="tabular-nums">{paper.year}</td>
          <td>
            <StatusBadges paper={paper} />
          </td>
          <td>{paper.uploadedBy.displayName}</td>
          <td className="whitespace-nowrap">{formatDate(paper.updatedAt)}</td>
        </tr>
      ))}
    </Table>
  );
}

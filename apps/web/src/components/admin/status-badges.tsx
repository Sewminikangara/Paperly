import type { AdminPaperSummary } from '@paperly/shared';
import { Badge, type Tone } from '@/components/ui/feedback';
import { sentence } from '@/lib/format';

const PUBLICATION: Record<AdminPaperSummary['status'], Tone> = {
  draft: 'neutral',
  published: 'success',
  archived: 'warning',
};
const REVIEW: Record<AdminPaperSummary['reviewStatus'], Tone> = {
  not_submitted: 'neutral',
  pending: 'info',
  approved: 'success',
  changes_requested: 'danger',
};

export function StatusBadges({
  paper,
}: {
  paper: Pick<AdminPaperSummary, 'status' | 'reviewStatus'>;
}) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge tone={PUBLICATION[paper.status]}>{sentence(paper.status)}</Badge>
      {paper.status === 'draft' && (
        <Badge tone={REVIEW[paper.reviewStatus]}>{sentence(paper.reviewStatus)}</Badge>
      )}
    </span>
  );
}

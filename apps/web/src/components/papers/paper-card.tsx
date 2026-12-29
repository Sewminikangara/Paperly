import type { PaperSummary } from '@paperly/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/feedback';
import { languageName } from '@/lib/format';

/** Laid out like the head of an answer sheet: the year sits in the margin, left of a red rule. */
export function PaperCard({ paper, footer }: { paper: PaperSummary; footer?: ReactNode }) {
  return (
    <article className="relative grid grid-cols-[5.25rem_1fr] rounded-card border border-line bg-surface transition-colors focus-within:border-accent hover:border-accent sm:grid-cols-[7rem_1fr]">
      <div className="border-r-2 border-margin-rule px-3 py-4 text-right sm:px-4">
        <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{paper.year}</p>
        {paper.session && <p className="text-xs text-muted">{paper.session}</p>}
      </div>
      <div className="min-w-0 px-4 py-4 sm:px-5">
        <h3 className="text-lg leading-snug font-semibold">
          <Link
            href={`/papers/${paper.slug}`}
            className="outline-none after:absolute after:inset-0"
          >
            {paper.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted">
          {[paper.subject.name, paper.grade.name, paper.examination.name, paper.paperCode]
            .filter(Boolean)
            .join(', ')}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge>{paper.category.name}</Badge>
          <Badge>{languageName(paper.language)}</Badge>
          {paper.hasMarkingScheme && <Badge tone="success">Marking scheme</Badge>}
        </div>
        {footer && <div className="relative z-10 mt-3 text-sm text-muted">{footer}</div>}
      </div>
    </article>
  );
}

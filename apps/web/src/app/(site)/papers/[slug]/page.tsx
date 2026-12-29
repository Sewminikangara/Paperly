import { formatBytes, type PaperDetail } from '@paperly/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { BookmarkButton, PaperFiles, RecordView } from '@/components/papers/paper-actions';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/feedback';
import { getDataOr404 } from '@/lib/api-server';
import { formatDate, languageName } from '@/lib/format';
import { getViewer } from '@/lib/session';

type Props = { params: Promise<{ slug: string }> };
const loadPaper = cache((slug: string) =>
  getDataOr404<PaperDetail>(`/papers/${encodeURIComponent(slug)}`),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const paper = await loadPaper((await params).slug);
  return {
    title: paper.title,
    description: `${paper.subject.name}, ${paper.grade.name}, ${paper.examination.name} ${paper.year}`,
  };
}

export default async function PaperPage({ params }: Props) {
  const { slug } = await params;
  const [paper, viewer] = await Promise.all([loadPaper(slug), getViewer()]);
  const facts: [string, string, string?][] = [
    ['Subject', paper.subject.name, `/papers?subject=${paper.subject.slug}`],
    ['Grade', paper.grade.name, `/papers?grade=${paper.grade.slug}`],
    ['Examination', paper.examination.name, `/papers?examination=${paper.examination.slug}`],
    ['Year', `${paper.year}${paper.session && `, ${paper.session}`}`],
    ['Board', paper.board.name, `/papers?board=${paper.board.slug}`],
    ['Curriculum', paper.curriculum.name, `/papers?curriculum=${paper.curriculum.slug}`],
    ['Language', languageName(paper.language)],
  ];
  if (paper.paperCode) facts.push(['Paper code', paper.paperCode]);
  if (paper.fileSize) facts.push(['File', `PDF, ${formatBytes(paper.fileSize)}`]);
  if (paper.publishedAt) facts.push(['Added', formatDate(paper.publishedAt)]);

  return (
    <article className="page py-10">
      <nav aria-label="Breadcrumb" className="pb-4 text-sm text-muted">
        <Link href="/papers" className="link">
          Browse papers
        </Link>{' '}
        /{' '}
        <Link href={`/papers?subject=${paper.subject.slug}`} className="link">
          {paper.subject.name}
        </Link>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-4 pb-8">
        <div className="max-w-3xl space-y-3">
          <h1 className="text-title font-bold">{paper.title}</h1>
          <div className="flex flex-wrap gap-2">
            <Badge>{paper.category.name}</Badge>
            {paper.hasMarkingScheme && <Badge tone="success">Marking scheme</Badge>}
          </div>
        </div>
        {viewer && <BookmarkButton paperId={paper.id} initial={paper.isBookmarked ?? false} />}
      </header>
      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-6">
          {paper.description && (
            <p className="max-w-2xl leading-relaxed whitespace-pre-line">{paper.description}</p>
          )}
          {viewer ? (
            <>
              <PaperFiles
                paperId={paper.id}
                kinds={
                  paper.hasMarkingScheme ? ['question_paper', 'marking_scheme'] : ['question_paper']
                }
              />
              <RecordView paperId={paper.id} />
            </>
          ) : (
            <div className="rounded-card border border-line bg-surface p-6">
              <h2 className="text-lg font-semibold">Sign in to open this paper</h2>
              <p className="mt-1 text-muted">
                A free account lets you view, download and bookmark papers.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <ButtonLink href={`/sign-in?next=/papers/${paper.slug}`}>Sign in</ButtonLink>
                <ButtonLink href="/register" variant="secondary">
                  Create account
                </ButtonLink>
              </div>
            </div>
          )}
        </div>
        <dl className="h-fit divide-y divide-line border-y border-line text-sm">
          {facts.map(([term, value, href]) => (
            <div key={term} className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted">{term}</dt>
              <dd className="text-right font-medium">
                {href ? (
                  <Link href={href} className="hover:text-accent hover:underline">
                    {value}
                  </Link>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

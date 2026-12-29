import type { Examination, Grade, PaperSummary, Subject } from '@paperly/shared';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { PaperCard } from '@/components/papers/paper-card';
import { SearchBox } from '@/components/papers/search-box';
import { getData, getPage } from '@/lib/api-server';

export default async function HomePage() {
  const [subjects, grades, examinations, latest] = await Promise.all([
    getData<Subject[]>('/subjects'),
    getData<Grade[]>('/grades'),
    getData<Examination[]>('/examinations'),
    getPage<PaperSummary>('/papers', { pageSize: 5, sort: 'newest' }),
  ]);
  const shelves = [
    { title: 'Subjects', path: '/subjects', filter: 'subject', items: subjects },
    { title: 'Grades', path: '/grades', filter: 'grade', items: grades },
    { title: 'Examinations', path: '/examinations', filter: 'examination', items: examinations },
  ].filter((shelf) => shelf.items.length > 0);

  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="page grid grid-cols-[1.5rem_1fr] sm:grid-cols-[5rem_1fr]">
          <div aria-hidden className="border-r-2 border-margin-rule" />
          <div className="max-w-3xl py-14 pl-5 sm:py-24 sm:pl-10">
            <h1 className="text-display font-bold">
              Practise with the papers that{' '}
              <span className="bg-[linear-gradient(transparent_62%,var(--marker)_62%,var(--marker)_92%,transparent_92%)] dark:bg-[linear-gradient(transparent_86%,var(--marker)_86%,var(--marker)_93%,transparent_93%)]">
                came before
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Past and model examination papers, organised by subject, grade and year, with marking
              schemes when they are released.
            </p>
            <div className="mt-8 max-w-2xl">
              <SearchBox />
            </div>
          </div>
        </div>
      </section>

      <div className="page space-y-14 pt-12">
        {shelves.length > 0 && (
          <div className="grid gap-10 md:grid-cols-3">
            {shelves.map(({ title, path, filter, items }) => (
              <section key={path}>
                <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
                <ul className="mt-3 border-t border-line">
                  {items.slice(0, 6).map((item) => (
                    <li key={item.id} className="border-b border-line">
                      <Link
                        href={`/papers?${filter}=${item.slug}`}
                        className="flex min-h-11 items-center justify-between gap-3 hover:text-accent"
                      >
                        <span className="truncate font-medium">{item.name}</span>
                        <span className="text-sm text-muted tabular-nums">{item.paperCount}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {items.length > 6 && (
                  <Link href={path} className="link mt-3 inline-flex min-h-11 items-center gap-1">
                    All {title.toLowerCase()} <ArrowRight aria-hidden className="size-4" />
                  </Link>
                )}
              </section>
            ))}
          </div>
        )}
        <section>
          <div className="flex items-baseline justify-between gap-4 pb-4">
            <h2 className="text-xl font-semibold tracking-tight">Recently added</h2>
            {latest.meta.total > 5 && (
              <Link href="/papers" className="link">
                Browse all papers
              </Link>
            )}
          </div>
          {latest.data.length ? (
            <ul className="space-y-3">
              {latest.data.map((paper) => (
                <li key={paper.id}>
                  <PaperCard paper={paper} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">
              No papers have been published yet. New papers will be listed here.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

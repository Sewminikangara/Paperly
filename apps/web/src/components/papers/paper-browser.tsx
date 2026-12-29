import type { PaperQuery, PaperSummary } from '@paperly/shared';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { Pagination } from '@/components/ui/pagination';
import { getPage } from '@/lib/api-server';
import { count } from '@/lib/format';
import { PaperCard } from './paper-card';
import { activeFilters, loadFilterOptions, PaperFilters } from './paper-filters';

export async function PaperBrowser({ query, path }: { query: PaperQuery; path: string }) {
  const [results, options] = await Promise.all([
    getPage<PaperSummary>('/papers', query),
    loadFilterOptions(),
  ]);
  const narrowed = activeFilters(query) > 0 || Boolean(query.q);
  const { page: _page, pageSize: _pageSize, ...params } = query;
  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside aria-label="Search and filters">
        <PaperFilters query={query} options={options} path={path} />
      </aside>
      <section aria-label="Results" className="min-w-0">
        <p role="status" className="pb-3 text-sm text-muted">
          {count(results.meta.total, 'paper')}
        </p>
        {results.data.length ? (
          <ul className="space-y-3">
            {results.data.map((paper) => (
              <li key={paper.id}>
                <PaperCard paper={paper} />
              </li>
            ))}
          </ul>
        ) : narrowed ? (
          <EmptyState
            title="No papers match"
            action={
              <ButtonLink href={path} variant="secondary">
                Clear search and filters
              </ButtonLink>
            }
          >
            Try fewer filters or a shorter keyword.
          </EmptyState>
        ) : (
          <EmptyState title="No papers have been published yet">
            Papers appear here as soon as the content team publishes them.
          </EmptyState>
        )}
        <Pagination meta={results.meta} path={path} params={params} />
      </section>
    </div>
  );
}

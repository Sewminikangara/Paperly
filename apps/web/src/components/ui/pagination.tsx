import type { PageMeta } from '@paperly/shared';
import { toQueryString } from '@/lib/params';
import { ButtonLink } from './button';

export function Pagination({
  meta,
  path,
  params = {},
}: {
  meta: PageMeta;
  path: string;
  params?: Record<string, string | number | undefined>;
}) {
  if (meta.totalPages <= 1) return null;
  const href = (page: number) => `${path}${toQueryString({ ...params, page })}`;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 pt-6 text-sm">
      {meta.page > 1 ? (
        <ButtonLink size="sm" variant="secondary" href={href(meta.page - 1)} rel="prev">
          Previous
        </ButtonLink>
      ) : (
        <span />
      )}
      <span className="text-muted tabular-nums">
        Page {meta.page} of {meta.totalPages}
      </span>
      {meta.page < meta.totalPages ? (
        <ButtonLink size="sm" variant="secondary" href={href(meta.page + 1)} rel="next">
          Next
        </ButtonLink>
      ) : (
        <span />
      )}
    </nav>
  );
}

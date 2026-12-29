import type { Paginated, Pagination } from '@paperly/shared';

export const pageArgs = ({ page, pageSize }: Pagination) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

export function paginated<T>(
  data: T[],
  total: number,
  { page, pageSize }: Pagination,
): Paginated<T> {
  return { data, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}

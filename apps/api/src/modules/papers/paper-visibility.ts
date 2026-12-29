import type { CurrentUser } from '@paperly/shared';
import { can } from '../../common/request-context.js';

/**
 * The single definition of which papers a reader may see. Built only from constants, so it is safe
 * to embed in SQL. Staff preview of unpublished papers goes through the admin endpoints instead.
 */
export function visiblePapersSql(alias: string, user: CurrentUser | null): string {
  const visibilities = ['public'];
  if (user) visibilities.push('registered');
  if (can(user, 'papers.manage')) visibilities.push('staff');
  const list = visibilities.map((value) => `'${value}'`).join(', ');
  return `(${alias}.deleted_at IS NULL AND ${alias}.status = 'published' AND ${alias}.visibility IN (${list}))`;
}

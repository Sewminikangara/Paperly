import { describe, expect, it } from 'vitest';
import {
  emailSchema,
  MAX_PAGE_SIZE,
  newPasswordSchema,
  paperQuerySchema,
  PERMISSIONS,
  reviewDecisionSchema,
  ROLE_PERMISSIONS,
  slugify,
  slugSchema,
} from '../src/index.js';

describe('shared validation', () => {
  it('normalises email addresses', () => {
    expect(emailSchema.parse('  Student@Example.TEST ')).toBe('student@example.test');
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
  });

  it.each(['short', 'aaaaaaaaaaaaaaaa', 'x'.repeat(129)])('rejects weak password %s', (value) => {
    expect(newPasswordSchema.safeParse(value).success).toBe(false);
  });

  it('bounds pagination', () => {
    expect(paperQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 20 });
    expect(paperQuerySchema.safeParse({ pageSize: MAX_PAGE_SIZE + 1 }).success).toBe(false);
    expect(paperQuerySchema.safeParse({ page: 0 }).success).toBe(false);
  });

  it('requires notes when changes are requested', () => {
    expect(reviewDecisionSchema.safeParse({ decision: 'request_changes' }).success).toBe(false);
    expect(reviewDecisionSchema.safeParse({ decision: 'approve' }).success).toBe(true);
  });

  it('creates slugs that satisfy the slug schema', () => {
    const slug = slugify('  Économie & Gestion — Paper 2! ');
    expect(slug).toBe('economie-gestion-paper-2');
    expect(slugSchema.safeParse(slug).success).toBe(true);
    expect(slugify('ගණිතය')).toBe('');
  });
});

describe('role grants', () => {
  it('reserves privileged user management for super administrators', () => {
    expect(ROLE_PERMISSIONS.administrator).not.toContain('users.manage_privileged');
    expect(ROLE_PERMISSIONS.super_administrator).toEqual(PERMISSIONS);
    expect(ROLE_PERMISSIONS.content_manager).not.toContain('papers.publish');
    expect(ROLE_PERMISSIONS.student).toHaveLength(0);
  });
});

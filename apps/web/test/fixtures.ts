import type { AdminPaperDetail, CurrentUser, PaperSummary } from '@paperly/shared';
import { ROLE_PERMISSIONS, type RoleKey } from '@paperly/shared';
import { vi } from 'vitest';

const ref = (name: string) => ({ id: crypto.randomUUID(), name, slug: name.toLowerCase() });

export const summary: PaperSummary = {
  id: crypto.randomUUID(),
  slug: 'sample-paper',
  title: 'Sample paper',
  paperCode: 'Paper 1',
  language: 'si',
  subject: ref('Physics'),
  grade: ref('Grade 12'),
  board: ref('Board'),
  curriculum: ref('National'),
  examination: ref('Advanced'),
  category: ref('Past paper'),
  year: 2019,
  session: '',
  hasMarkingScheme: false,
  publishedAt: null,
};

export const adminPaper = (changes: Partial<AdminPaperDetail> = {}): AdminPaperDetail => ({
  ...summary,
  status: 'draft',
  reviewStatus: 'not_submitted',
  visibility: 'public',
  updatedAt: new Date().toISOString(),
  uploadedBy: { id: crypto.randomUUID(), displayName: 'Uploader' },
  description: null,
  examinationYearId: crypto.randomUUID(),
  version: 1,
  reviewNotes: null,
  reviewedBy: null,
  reviewedAt: null,
  files: [],
  markingSchemeReleased: false,
  ...changes,
});

export const userWith = (role: RoleKey): CurrentUser => ({
  id: crypto.randomUUID(),
  email: 'x@example.test',
  displayName: role,
  role,
  permissions: [...ROLE_PERMISSIONS[role]],
});

/** Answers every request with one response and records the calls. */
export function stubFetch(status: number, body?: unknown) {
  const mock = vi.fn<typeof fetch>(
    async () => new Response(body ? JSON.stringify(body) : null, { status }),
  );
  vi.stubGlobal('fetch', mock);
  return mock;
}

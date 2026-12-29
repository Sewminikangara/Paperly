import { z } from 'zod';
import {
  optionalText,
  paginationSchema,
  slugSchema,
  timestampSchema,
  uuidSchema,
} from './common.js';

export const PUBLICATION_STATUSES = ['draft', 'published', 'archived'] as const;
export const REVIEW_STATUSES = [
  'not_submitted',
  'pending',
  'approved',
  'changes_requested',
] as const;
/** public: anyone sees the listing. registered: signed-in users only. staff: content staff only. */
export const VISIBILITIES = ['public', 'registered', 'staff'] as const;
export const FILE_KINDS = ['question_paper', 'marking_scheme'] as const;
export const SCAN_STATUSES = ['clean', 'not_scanned'] as const;
export const PAPER_SORTS = ['relevance', 'newest', 'year_desc', 'year_asc', 'title'] as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type Visibility = (typeof VISIBILITIES)[number];
export type FileKind = (typeof FILE_KINDS)[number];
export type ScanStatus = (typeof SCAN_STATUSES)[number];
export type PaperSort = (typeof PAPER_SORTS)[number];

/** BCP 47 language tag, e.g. "en", "si", "ta", "pt-BR". */
export const languageSchema = z
  .string()
  .trim()
  .max(12)
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/, 'Use a language tag such as "en" or "pt-BR"');

export const paperInputSchema = z.object({
  title: z.string().trim().min(3, 'Enter a title').max(200),
  /** Component or variant, e.g. "Paper 2". Part of the duplicate check. */
  paperCode: z.string().trim().max(40).default(''),
  description: optionalText(4000),
  subjectId: uuidSchema,
  gradeId: uuidSchema,
  curriculumId: uuidSchema,
  examinationYearId: uuidSchema,
  categoryId: uuidSchema,
  language: languageSchema,
  visibility: z.enum(VISIBILITIES).default('public'),
});
export type PaperInput = z.infer<typeof paperInputSchema>;

/** `version` is the value last read by the client; a mismatch means someone else edited first. */
export const paperUpdateSchema = paperInputSchema.extend({ version: z.number().int().min(1) });
export type PaperUpdateInput = z.infer<typeof paperUpdateSchema>;

export const reviewDecisionSchema = z
  .object({ decision: z.enum(['approve', 'request_changes']), notes: optionalText(2000) })
  .refine((value) => value.decision === 'approve' || value.notes, {
    path: ['notes'],
    message: 'Explain what needs to change',
  });
export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;

export const markingSchemeReleaseSchema = z.object({ released: z.boolean() });
export type MarkingSchemeReleaseInput = z.infer<typeof markingSchemeReleaseSchema>;

const filterFields = {
  q: z.string().trim().max(120).optional(),
  subject: slugSchema.optional(),
  grade: slugSchema.optional(),
  board: slugSchema.optional(),
  curriculum: slugSchema.optional(),
  examination: slugSchema.optional(),
  category: slugSchema.optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  language: languageSchema.optional(),
};

export const paperQuerySchema = paginationSchema.extend({
  ...filterFields,
  sort: z.enum(PAPER_SORTS).optional(),
});
export type PaperQuery = z.output<typeof paperQuerySchema>;

export const adminPaperQuerySchema = paperQuerySchema.extend({
  status: z.enum(PUBLICATION_STATUSES).optional(),
  reviewStatus: z.enum(REVIEW_STATUSES).optional(),
});
export type AdminPaperQuery = z.output<typeof adminPaperQuerySchema>;

const refSchema = z.object({ id: uuidSchema, name: z.string(), slug: z.string() });
export type Ref = z.infer<typeof refSchema>;

export const paperSummarySchema = z.object({
  id: uuidSchema,
  slug: z.string(),
  title: z.string(),
  paperCode: z.string(),
  language: z.string(),
  subject: refSchema,
  grade: refSchema,
  board: refSchema,
  curriculum: refSchema,
  examination: refSchema,
  category: refSchema,
  year: z.number().int(),
  session: z.string(),
  hasMarkingScheme: z.boolean(),
  publishedAt: timestampSchema.nullable(),
});
export type PaperSummary = z.infer<typeof paperSummarySchema>;

export const paperDetailSchema = paperSummarySchema.extend({
  description: z.string().nullable(),
  fileSize: z.number().int().nullable(),
  /** Null when the caller is not signed in. */
  isBookmarked: z.boolean().nullable(),
});
export type PaperDetail = z.infer<typeof paperDetailSchema>;

export const paperFileSchema = z.object({
  id: uuidSchema,
  kind: z.enum(FILE_KINDS),
  originalName: z.string(),
  size: z.number().int(),
  sha256: z.string(),
  scanStatus: z.enum(SCAN_STATUSES),
  uploadedBy: z.string().nullable(),
  createdAt: timestampSchema,
});
export type PaperFileInfo = z.infer<typeof paperFileSchema>;

export const adminPaperSummarySchema = paperSummarySchema.extend({
  status: z.enum(PUBLICATION_STATUSES),
  reviewStatus: z.enum(REVIEW_STATUSES),
  visibility: z.enum(VISIBILITIES),
  updatedAt: timestampSchema,
  uploadedBy: z.object({ id: uuidSchema, displayName: z.string() }),
});
export type AdminPaperSummary = z.infer<typeof adminPaperSummarySchema>;

export const adminPaperDetailSchema = adminPaperSummarySchema.extend({
  description: z.string().nullable(),
  examinationYearId: uuidSchema,
  version: z.number().int(),
  reviewNotes: z.string().nullable(),
  reviewedBy: z.string().nullable(),
  reviewedAt: timestampSchema.nullable(),
  files: z.array(paperFileSchema),
  markingSchemeReleased: z.boolean(),
});
export type AdminPaperDetail = z.infer<typeof adminPaperDetailSchema>;

export const adminFileSchema = paperFileSchema.extend({
  paper: z.object({ id: uuidSchema, title: z.string() }),
});
export type AdminFile = z.infer<typeof adminFileSchema>;

export const fileAccessSchema = z.object({
  kind: z.enum(FILE_KINDS).default('question_paper'),
  disposition: z.enum(['inline', 'attachment']).default('attachment'),
});
export type FileAccessInput = z.input<typeof fileAccessSchema>;

export const signedUrlSchema = z.object({ url: z.string(), expiresAt: timestampSchema });
export type SignedUrl = z.infer<typeof signedUrlSchema>;

/** A paper with the time the user bookmarked, viewed or downloaded it. */
export const activityItemSchema = z.object({
  id: uuidSchema,
  occurredAt: timestampSchema,
  kind: z.enum(FILE_KINDS).optional(),
  /** Null when the paper has since been withdrawn. */
  paper: paperSummarySchema.nullable(),
  paperTitle: z.string(),
});
export type ActivityItem = z.infer<typeof activityItemSchema>;

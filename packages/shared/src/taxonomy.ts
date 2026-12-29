import { z } from 'zod';
import { optionalText, slugSchema, uuidSchema } from './common.js';

/** Fields shared by every catalogue dimension. */
const baseInput = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  slug: slugSchema,
  description: optionalText(1000),
  isActive: z.boolean().default(true),
});
const baseItem = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  /** Published papers visible to the caller. */
  paperCount: z.number().int(),
});

export const subjectInputSchema = baseInput;
export const categoryInputSchema = baseInput;
export const gradeInputSchema = baseInput.extend({ level: z.number().int().min(0).max(100) });
export const boardInputSchema = baseInput.extend({
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2})?$/, 'Use a two-letter ISO country code')
    .nullish()
    .transform((value) => value || null),
});
export const curriculumInputSchema = baseInput.extend({ boardId: uuidSchema });
export const examinationInputSchema = baseInput.extend({ boardId: uuidSchema });
export const examinationYearInputSchema = z.object({
  year: z.number().int().min(1900).max(2100),
  /** Sitting within the year, e.g. "May/June". Empty when there is a single sitting. */
  session: z.string().trim().max(40).default(''),
});
export type SubjectInput = z.infer<typeof subjectInputSchema>;
export type GradeInput = z.infer<typeof gradeInputSchema>;
export type BoardInput = z.infer<typeof boardInputSchema>;
export type CurriculumInput = z.infer<typeof curriculumInputSchema>;
export type ExaminationInput = z.infer<typeof examinationInputSchema>;
export type ExaminationYearInput = z.infer<typeof examinationYearInputSchema>;

export const subjectSchema = baseItem;
export const categorySchema = baseItem;
export const gradeSchema = baseItem.extend({ level: z.number().int() });
export const boardSchema = baseItem.extend({ countryCode: z.string().nullable() });
export const curriculumSchema = baseItem.extend({ boardId: uuidSchema });
export const examinationYearSchema = z.object({
  id: uuidSchema,
  year: z.number().int(),
  session: z.string(),
});
export const examinationSchema = baseItem.extend({
  boardId: uuidSchema,
  years: z.array(examinationYearSchema),
});
export type Subject = z.infer<typeof subjectSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Grade = z.infer<typeof gradeSchema>;
export type Board = z.infer<typeof boardSchema>;
export type Curriculum = z.infer<typeof curriculumSchema>;
export type ExaminationYear = z.infer<typeof examinationYearSchema>;
export type Examination = z.infer<typeof examinationSchema>;

export const taxonomyQuerySchema = z.object({
  /** Requires `taxonomy.manage` or `papers.manage`; ignored for everyone else. */
  includeInactive: z.stringbool().default(false),
});
export type TaxonomyQuery = z.output<typeof taxonomyQuerySchema>;

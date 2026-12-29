import { z } from 'zod';
import { ROLES } from './access.js';
import { displayNameSchema } from './auth.js';
import { paginationSchema, timestampSchema, uuidSchema } from './common.js';

export const USER_STATUSES = ['active', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const profileSchema = z.object({
  id: uuidSchema,
  email: z.string(),
  displayName: z.string(),
  gradeId: uuidSchema.nullable(),
  createdAt: timestampSchema,
});
export type Profile = z.infer<typeof profileSchema>;

export const profileUpdateSchema = z.object({
  displayName: displayNameSchema,
  gradeId: uuidSchema.nullable(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const adminUserQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});
export type AdminUserQuery = z.output<typeof adminUserQuerySchema>;

export const adminUserSchema = z.object({
  id: uuidSchema,
  email: z.string(),
  displayName: z.string(),
  role: z.enum(ROLES),
  status: z.enum(USER_STATUSES),
  emailVerified: z.boolean(),
  createdAt: timestampSchema,
  lastLoginAt: timestampSchema.nullable(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const roleUpdateSchema = z.object({ role: z.enum(ROLES) });
export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>;

export const suspendSchema = z.object({
  reason: z.string().trim().min(3, 'Give a reason for the audit log').max(500),
});
export type SuspendInput = z.infer<typeof suspendSchema>;

export const auditQuerySchema = paginationSchema.extend({
  action: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z_.]*$/)
    .optional(),
  actorId: uuidSchema.optional(),
  entityId: uuidSchema.optional(),
});
export type AuditQuery = z.output<typeof auditQuerySchema>;

export const auditLogSchema = z.object({
  id: uuidSchema,
  action: z.string(),
  actor: z.object({ id: uuidSchema, email: z.string() }).nullable(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  ip: z.string().nullable(),
  createdAt: timestampSchema,
});
export type AuditLogEntry = z.infer<typeof auditLogSchema>;

/** Every setting listed here changes real behaviour; see SettingsService in the API. */
export const settingsSchema = z.object({
  registrationEnabled: z.boolean(),
  /** Effective limit is the lower of this and the server's MAX_UPLOAD_MB. */
  maxUploadMb: z.number().int().min(1).max(100),
  /** Shown as a banner across the site when not empty. */
  announcement: z.string().trim().max(280),
});
export type Settings = z.infer<typeof settingsSchema>;
export const settingsUpdateSchema = settingsSchema.partial();
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

export const publicSettingsSchema = settingsSchema.pick({
  registrationEnabled: true,
  announcement: true,
});
export type PublicSettings = z.infer<typeof publicSettingsSchema>;

export const adminOverviewSchema = z.object({
  papers: z.object({
    draft: z.number().int(),
    published: z.number().int(),
    archived: z.number().int(),
    pendingReview: z.number().int(),
  }),
  users: z.number().int(),
  downloadsLast30Days: z.number().int(),
  storageBytes: z.number().int(),
});
export type AdminOverview = z.infer<typeof adminOverviewSchema>;

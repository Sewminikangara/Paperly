/**
 * Role and permission vocabulary. The database is the runtime source of truth for which role holds
 * which permission; this file defines the names both applications compile against.
 *
 * "Guest" is deliberately not a stored role: a guest is a request without a session.
 */
export const ROLES = [
  'student',
  'content_manager',
  'administrator',
  'super_administrator',
] as const;
export type RoleKey = (typeof ROLES)[number];

export const ROLE_LABELS: Record<RoleKey, string> = {
  student: 'Student',
  content_manager: 'Content manager',
  administrator: 'Administrator',
  super_administrator: 'Super administrator',
};

export const PERMISSIONS = [
  'papers.manage',
  'papers.review',
  'papers.publish',
  'papers.delete',
  'taxonomy.manage',
  'files.read',
  'users.read',
  'users.manage',
  'users.manage_privileged',
  'audit.read',
  'settings.manage',
] as const;
export type PermissionKey = (typeof PERMISSIONS)[number];

/** Seeded role grants. An integration test asserts that the migrated database matches this map. */
export const ROLE_PERMISSIONS: Record<RoleKey, readonly PermissionKey[]> = {
  student: [],
  content_manager: ['papers.manage', 'taxonomy.manage', 'files.read'],
  administrator: PERMISSIONS.filter((permission) => permission !== 'users.manage_privileged'),
  super_administrator: PERMISSIONS,
};

/** Roles that only a holder of `users.manage_privileged` may grant, revoke or act upon. */
export const PRIVILEGED_ROLES: readonly RoleKey[] = ['administrator', 'super_administrator'];

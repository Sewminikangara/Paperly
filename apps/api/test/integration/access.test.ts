import { randomUUID } from 'node:crypto';
import { type PermissionKey, ROLE_PERMISSIONS, type RoleKey, ROLES } from '@paperly/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOpenApi } from '../../src/app.setup.js';
import { getEnv } from '../../src/config/env.js';
import { schemaDrift } from '../../src/database/schema-drift.js';
import { startApp, type TestApp } from './harness.js';

let t: TestApp;
type User = Awaited<ReturnType<TestApp['createUser']>>;
const users = {} as Record<RoleKey, User>;
beforeAll(async () => {
  t = await startApp();
  for (const role of ROLES) users[role] = await t.createUser(role);
});
afterAll(() => t?.stop());

describe('database', () => {
  it('matches the entities', async () => expect(await schemaDrift(t.db)).toEqual([]));

  it('seeds the documented role grants', async () => {
    const rows = (await t.db.query(`SELECT role_key, permission_key FROM role_permissions`)) as {
      role_key: RoleKey;
      permission_key: PermissionKey;
    }[];
    for (const role of ROLES) {
      const granted = rows.filter((row) => row.role_key === role).map((row) => row.permission_key);
      expect(granted.sort()).toEqual([...ROLE_PERMISSIONS[role]].sort());
    }
  });

  it('keeps the audit log append-only', async () => {
    await expect(t.db.query(`UPDATE audit_logs SET action = 'x'`)).rejects.toThrow('append-only');
    await expect(t.db.query(`DELETE FROM audit_logs`)).rejects.toThrow('append-only');
  });
});

describe('every route', () => {
  it('enforces its declared access rule for every role', async () => {
    const { paths } = createOpenApi(t.app, getEnv());
    let checked = 0;
    for (const [path, operations] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const rule = (operation as Record<string, unknown>)['x-access'] as string | PermissionKey[];
        expect(rule, `${method} ${path} has no access rule`).toBeDefined();
        if (path.startsWith('/api/v1/admin')) expect(Array.isArray(rule), path).toBe(true);
        if (rule === 'public') continue;

        const url = path.replace(/^\/api\/v1/, '').replace(/\{\w+\}/g, randomUUID());
        const verb = method as 'get';
        const guest = await t.client()[verb](url);
        expect(guest.status, `guest ${method} ${path}`).toBe(401);
        if (!Array.isArray(rule)) continue;
        for (const role of ROLES) {
          const allowed = rule.some((key) => ROLE_PERMISSIONS[role].includes(key));
          const { status } = await users[role].api[verb](url);
          if (allowed) expect(status, `${role} ${method} ${path}`).not.toBe(403);
          else expect(status, `${role} ${method} ${path}`).toBe(403);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe('user management', () => {
  const role = (actor: User, target: User, next: RoleKey) =>
    actor.api.put(`/admin/users/${target.id}/role`).send({ role: next });

  it('stops administrators from escalating or touching peers', async () => {
    const admin = users.administrator;
    const student = await t.createUser('student');
    await role(admin, student, 'administrator').expect(403);
    await role(admin, users.super_administrator, 'student').expect(403);
    await role(admin, admin, 'super_administrator').expect(403);
    await role(admin, student, 'content_manager').expect(200);
    await role(users.super_administrator, student, 'administrator').expect(200);
    await admin.api
      .post(`/admin/users/${student.id}/suspend`)
      .send({ reason: 'testing' })
      .expect(403);
  });

  it('suspends at once and records the reason', async () => {
    const student = await t.createUser('student');
    const path = `/admin/users/${student.id}`;
    await users.administrator.api.post(`${path}/suspend`).send({}).expect(422);
    await users.administrator.api
      .post(`${path}/suspend`)
      .send({ reason: 'Shared account' })
      .expect(200);
    await student.api.get('/users/me').expect(401);
    const login = await t
      .client()
      .post('/auth/login')
      .send({ email: student.email, password: 'correct horse battery staple' })
      .expect(403);
    expect(login.body.error.code).toBe('ACCOUNT_SUSPENDED');
    const logs = await users.administrator.api
      .get(`/admin/audit-logs?entityId=${student.id}&action=user.suspended`)
      .expect(200);
    expect(logs.body.data[0].metadata.reason).toBe('Shared account');
    await users.administrator.api.post(`${path}/reactivate`).expect(200);
    await t.signIn(student.email);
  });

  it('always keeps one super administrator', async () => {
    const second = await t.createUser('super_administrator');
    await role(users.super_administrator, second, 'student').expect(200);
    const [a, b] = [
      await t.createUser('super_administrator'),
      await t.createUser('super_administrator'),
    ];
    await t.db.query(`UPDATE users SET role_key = 'student' WHERE id = $1`, [
      users.super_administrator.id,
    ]);
    await Promise.all([role(a, b, 'student'), role(b, a, 'student')]);
    const [{ count }] = await t.db.query(
      `SELECT count(*)::int FROM users WHERE role_key = 'super_administrator' AND status = 'active'`,
    );
    expect(count).toBeGreaterThanOrEqual(1);
    await t.db.query(`UPDATE users SET role_key = 'super_administrator' WHERE id = $1`, [
      users.super_administrator.id,
    ]);
  });

  it('treats search wildcards as text', async () => {
    const { body } = await users.administrator.api.get('/admin/users?q=%25').expect(200);
    expect(body.meta.total).toBe(0);
  });
});

describe('settings', () => {
  it('closes registration and shows the announcement', async () => {
    const { api } = users.administrator;
    await api
      .patch('/admin/settings')
      .send({ registrationEnabled: false, announcement: 'Hello' })
      .expect(200);
    const { body } = await t.client().get('/settings/public').expect(200);
    expect(body.data).toEqual({ registrationEnabled: false, announcement: 'Hello' });
    await t
      .client()
      .post('/auth/register')
      .send({
        displayName: 'A',
        email: 'late@example.test',
        password: 'correct horse battery staple',
      })
      .expect(403);
    await api.patch('/admin/settings').send({ maxUploadMb: 0 }).expect(422);
  });
});

describe('platform', () => {
  it('reports health', async () => {
    await t.http().get('/api/health/live').expect(200);
    const { body } = await t.http().get('/api/health/ready').expect(200);
    expect(body.data).toEqual({ status: 'up', database: 'up', migrations: 'up', storage: 'up' });
  });

  it('uses the error format everywhere', async () => {
    const missing = await t.http().get('/api/v1/nope').expect(404);
    expect(missing.body.error).toMatchObject({ code: 'NOT_FOUND', requestId: expect.any(String) });
    const broken = await t.http().post('/api/v1/auth/login').type('json').send('{').expect(400);
    expect(broken.body.error.code).toBe('BAD_REQUEST');
    expect(missing.get('X-Content-Type-Options')).toBe('nosniff');
    expect(missing.get('X-Powered-By')).toBeUndefined();
  });
});

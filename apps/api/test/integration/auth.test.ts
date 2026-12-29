import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, startApp, type TestApp, tokenFrom } from './harness.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t?.stop());

const account = (email: string) => ({ displayName: 'Ada', email, password: PASSWORD });

describe('registration', () => {
  it('requires verification before the first sign-in', async () => {
    const email = 'new@example.test';
    await t.client().post('/auth/register').send(account(email)).expect(202);
    const blocked = await t
      .client()
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(403);
    expect(blocked.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const token = await tokenFrom(t.mails, email, 'Confirm');
    await t.client().post('/auth/verify-email').send({ token }).expect(204);
    await t.client().post('/auth/verify-email').send({ token }).expect(400);

    const cookie = await t.signIn(email);
    const session = await t.client(cookie).get('/auth/session').expect(200);
    expect(session.body.data.user).toMatchObject({ email, role: 'student', permissions: [] });
    expect(session.body.data.user).not.toHaveProperty('sessionId');
  });

  it('does not reveal existing accounts', async () => {
    const { email } = await t.createUser('student');
    const fresh = await t
      .client()
      .post('/auth/register')
      .send(account('fresh@example.test'))
      .expect(202);
    const taken = await t.client().post('/auth/register').send(account(email)).expect(202);
    expect(taken.body).toEqual(fresh.body);
    const unknown = await t
      .client()
      .post('/auth/forgot-password')
      .send({ email: 'no@example.test' })
      .expect(202);
    const known = await t.client().post('/auth/forgot-password').send({ email }).expect(202);
    expect(known.body).toEqual(unknown.body);
  });

  it('reports field errors and ignores a requested role', async () => {
    const bad = await t
      .client()
      .post('/auth/register')
      .send({ displayName: '', email: 'x', password: 'short' })
      .expect(422);
    expect(bad.body.error.details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(['displayName', 'email', 'password']),
    );
    const email = 'sneaky@example.test';
    await t
      .client()
      .post('/auth/register')
      .send({ ...account(email), roleKey: 'super_administrator' })
      .expect(202);
    const [row] = await t.db.query(`SELECT role_key FROM users WHERE email = $1`, [email]);
    expect(row.role_key).toBe('student');
  });
});

describe('sign-in', () => {
  it('sets a hardened cookie and stores only digests', async () => {
    const { email } = await t.createUser('student');
    const response = await t
      .client()
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(204);
    const cookie = response.get('Set-Cookie')![0]!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const token = cookie.split(';')[0]!.split('=')[1];
    const rows = await t.db.query(`SELECT 1 FROM sessions WHERE token_hash = $1`, [token]);
    expect(rows).toHaveLength(0);
    const [user] = await t.db.query(`SELECT password_hash FROM users WHERE email = $1`, [email]);
    expect(user.password_hash).toMatch(/^\$argon2id\$/);
  });

  it('answers wrong password and unknown account identically', async () => {
    const { email } = await t.createUser('student');
    const wrong = await t
      .client()
      .post('/auth/login')
      .send({ email, password: 'nope' })
      .expect(401);
    const unknown = await t
      .client()
      .post('/auth/login')
      .send({ email: 'q@example.test', password: 'nope' })
      .expect(401);
    const { requestId: _a, ...first } = wrong.body.error;
    const { requestId: _b, ...second } = unknown.body.error;
    expect(first).toEqual(second);
  });

  it('locks an account after repeated failures, even in parallel', async () => {
    const { email } = await t.createUser('student');
    await Promise.all(
      Array.from({ length: 10 }, () =>
        t.client().post('/auth/login').send({ email, password: 'nope' }).expect(401),
      ),
    );
    await t.client().post('/auth/login').send({ email, password: PASSWORD }).expect(401);
    await t.db.query(
      `UPDATE users SET locked_until = now() - interval '1 second' WHERE email = $1`,
      [email],
    );
    await t.signIn(email);
  });
});

describe('sessions', () => {
  it('ends on sign-out', async () => {
    const user = await t.createUser('student');
    await user.api.post('/auth/logout').expect(204);
    await user.api.get('/users/me').expect(401);
  });

  it.each([
    ['expired', `expires_at = now()`],
    ['idle', `last_used_at = now() - interval '8 days'`],
  ])('rejects an %s session', async (_name, change) => {
    const user = await t.createUser('student');
    await t.db.query(`UPDATE sessions SET ${change} WHERE user_id = $1`, [user.id]);
    await user.api.get('/users/me').expect(401);
  });

  it('lists and revokes only your own', async () => {
    const [owner, stranger] = [await t.createUser('student'), await t.createUser('student')];
    const second = t.client(await t.signIn(owner.email));
    const { body } = await owner.api.get('/auth/sessions').expect(200);
    expect(body.data).toHaveLength(2);
    const other = body.data.find((s: { current: boolean }) => !s.current);
    await stranger.api.delete(`/auth/sessions/${other.id}`).expect(404);
    await owner.api.delete(`/auth/sessions/${other.id}`).expect(204);
    await second.get('/users/me').expect(401);
    await owner.api.get('/users/me').expect(200);
  });
});

describe('passwords', () => {
  it('resets once and signs out every device', async () => {
    const user = await t.createUser('student');
    await t.client().post('/auth/forgot-password').send({ email: user.email }).expect(202);
    const token = await tokenFrom(t.mails, user.email, 'Reset');
    const password = 'a completely new passphrase';
    await t.client().post('/auth/reset-password').send({ token, password }).expect(204);
    await t.client().post('/auth/reset-password').send({ token, password }).expect(400);
    await user.api.get('/users/me').expect(401);
    await t
      .client()
      .post('/auth/login')
      .send({ email: user.email, password: PASSWORD })
      .expect(401);
    await t.signIn(user.email, password);
  });

  it('rejects expired tokens and tokens for another purpose', async () => {
    const user = await t.createUser('student');
    await t.client().post('/auth/forgot-password').send({ email: user.email }).expect(202);
    const token = await tokenFrom(t.mails, user.email, 'Reset');
    await t.client().post('/auth/verify-email').send({ token }).expect(400);
    await t.db.query(`UPDATE auth_tokens SET expires_at = now() WHERE user_id = $1`, [user.id]);
    await t.client().post('/auth/reset-password').send({ token, password: PASSWORD }).expect(400);
  });

  it('changes with the current password and keeps this device signed in', async () => {
    const user = await t.createUser('student');
    const other = t.client(await t.signIn(user.email));
    const newPassword = 'another fine passphrase';
    await user.api
      .post('/auth/change-password')
      .send({ currentPassword: 'wrong', newPassword })
      .expect(422);
    await user.api
      .post('/auth/change-password')
      .send({ currentPassword: PASSWORD, newPassword })
      .expect(204);
    await user.api.get('/users/me').expect(200);
    await other.get('/users/me').expect(401);
  });
});

describe('request forgery', () => {
  it('rejects state changes from other origins', async () => {
    const { cookie } = await t.createUser('student');
    const logout = () => t.http().post('/api/v1/auth/logout').set('Cookie', cookie);
    const crossSite = await logout().set('Origin', 'https://evil.test').expect(403);
    expect(crossSite.body.error.code).toBe('CSRF_REJECTED');
    await logout().expect(403);
    await logout().set('Origin', 'null').expect(403);
    await t.client(cookie).get('/users/me').expect(200);
  });

  it('allows CORS only for the web origin', async () => {
    const other = await t.http().get('/api/v1/subjects').set('Origin', 'https://evil.test');
    expect(other.get('Access-Control-Allow-Origin')).toBeUndefined();
  });
});

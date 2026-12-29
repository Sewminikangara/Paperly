import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { RoleKey } from '@paperly/shared';
import pg from 'pg';
import supertest from 'supertest';
import { DataSource } from 'typeorm';
import type { MailMessage } from '../../src/mail/mail.service.js';

const ORIGIN = 'http://web.test';
export const PASSWORD = 'correct horse battery staple';

function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to a PostgreSQL database reserved for tests');
  return url;
}

/** Starts the real application on a new, migrated database that is dropped afterwards. */
export async function startApp(overrides: Record<string, string> = {}) {
  const adminUrl = testDatabaseUrl();
  const name = `paperly_it_${randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Client(adminUrl);
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  Object.assign(process.env, {
    DATABASE_URL: url.href,
    DATABASE_POOL_MAX: '5',
    RATE_LIMIT_AUTH_PER_MINUTE: '1000',
    ...overrides,
  });

  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/app.setup.js');
  const { getEnv } = await import('../../src/config/env.js');
  const { MAIL_TRANSPORT } = await import('../../src/mail/mail.service.js');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false,
    abortOnError: false,
  });
  const mails: MailMessage[] = [];
  app.get<{ send: unknown }>(MAIL_TRANSPORT).send = async (mail: MailMessage) =>
    void mails.push(mail);
  configureApp(app, getEnv());
  const db = app.get(DataSource);
  await db.runMigrations({ transaction: 'each' });
  await app.init();
  await app.listen(0, '127.0.0.1');

  const { hashPassword } = await import('../../src/security/password.js');
  const passwordHash = await hashPassword(PASSWORD);
  const http = () => supertest(app.getHttpServer());

  /** A client that sends the web origin and keeps its session cookie. */
  const client = (cookie = '') => {
    const call = (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (path: string) =>
      http()[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', cookie);
    return {
      get: call('get'),
      post: call('post'),
      put: call('put'),
      patch: call('patch'),
      delete: call('delete'),
    };
  };
  const signIn = async (email: string, password = PASSWORD) => {
    const response = await client().post('/auth/login').send({ email, password }).expect(204);
    const [cookie] = response.get('Set-Cookie')!;
    return cookie!.split(';')[0]!;
  };
  const createUser = async (role: RoleKey, email = `${role}-${randomUUID()}@example.test`) => {
    const [user] = (await db.query(
      `INSERT INTO users (email, password_hash, role_key, email_verified_at)
       VALUES ($1, $2, $3, now()) RETURNING id`,
      [email, passwordHash, role],
    )) as [{ id: string }];
    await db.query(`INSERT INTO user_profiles (user_id, display_name) VALUES ($1, $2)`, [
      user.id,
      role,
    ]);
    const cookie = await signIn(email);
    return { id: user.id, email, cookie, api: client(cookie) };
  };

  return {
    app,
    db,
    mails,
    http,
    client,
    signIn,
    createUser,
    async stop() {
      await app.close();
      await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
      await admin.end();
      await rm(process.env.STORAGE_LOCAL_DIR!, { recursive: true, force: true });
    },
  };
}
export type TestApp = Awaited<ReturnType<typeof startApp>>;
export type TestClient = ReturnType<TestApp['client']>;

/** Emails are sent without being awaited by the request. */
export async function tokenFrom(
  mails: MailMessage[],
  to: string,
  subject: string,
): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const mail = mails.findLast((item) => item.to === to && item.subject.includes(subject));
    const token = mail?.text.match(/#token=([\w-]{43})/)?.[1];
    if (token) return token;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`No "${subject}" email for ${to}`);
}

export const makePdf = (text: string = randomUUID()) => Buffer.from(`%PDF-1.7\n%${text}\n%%EOF\n`);

/** Creates one of each catalogue dimension through the API. */
export async function createCatalogue(api: TestClient) {
  const add = async (path: string, name: string, extra = {}) => {
    const slug = name.toLowerCase().replace(/\W+/g, '-');
    const response = await api
      .post(path)
      .send({ name, slug, ...extra })
      .expect(201);
    return response.body.data as { id: string; slug: string; name: string };
  };
  const board = await add('/boards', 'Test Board', { countryCode: 'LK' });
  const otherBoard = await add('/boards', 'Other Board');
  const [subject, otherSubject, grade, category, curriculum, otherCurriculum, examination] = [
    await add('/subjects', 'Physics'),
    await add('/subjects', 'History'),
    await add('/grades', 'Grade 12', { level: 12 }),
    await add('/categories', 'Past paper'),
    await add('/curriculums', 'National', { boardId: board.id }),
    await add('/curriculums', 'Foreign', { boardId: otherBoard.id }),
    await add('/examinations', 'Advanced Level', { boardId: board.id }),
  ];
  const year = async (value: number) =>
    (await api.post(`/examinations/${examination.id}/years`).send({ year: value }).expect(201)).body
      .data as { id: string };
  const [y2019, y2020] = [await year(2019), await year(2020)];
  const input = (overrides = {}) => ({
    title: 'Physics Advanced Level 2019',
    subjectId: subject.id,
    gradeId: grade.id,
    curriculumId: curriculum.id,
    examinationYearId: y2019.id,
    categoryId: category.id,
    language: 'en',
    ...overrides,
  });
  return {
    board,
    subject,
    otherSubject,
    grade,
    category,
    curriculum,
    otherCurriculum,
    examination,
    y2019,
    y2020,
    input,
  };
}

/** Takes a paper through the whole workflow as different members of staff. */
export async function publishPaper(
  editor: TestClient,
  admin: TestClient,
  input: object,
  scheme = false,
) {
  const paper = (await editor.post('/admin/papers').send(input).expect(201)).body.data as {
    id: string;
    slug: string;
  };
  const attach = (kind: string) =>
    editor
      .put(`/admin/papers/${paper.id}/files/${kind}`)
      .attach('file', makePdf(), { filename: 'paper.pdf', contentType: 'application/pdf' })
      .expect(200);
  await attach('question_paper');
  if (scheme) await attach('marking_scheme');
  await editor.post(`/admin/papers/${paper.id}/submit`).expect(200);
  await admin.post(`/admin/papers/${paper.id}/review`).send({ decision: 'approve' }).expect(200);
  await admin.post(`/admin/papers/${paper.id}/publish`).expect(200);
  return paper;
}

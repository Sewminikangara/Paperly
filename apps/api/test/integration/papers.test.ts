import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createCatalogue, makePdf, publishPaper, startApp, type TestApp } from './harness.js';

let t: TestApp;
let editor: Awaited<ReturnType<TestApp['createUser']>>;
let admin: typeof editor;
let student: typeof editor;
let c: Awaited<ReturnType<typeof createCatalogue>>;
let code = 0;
/** A valid paper that does not collide with the others. */
const unique = (overrides = {}) => c.input({ paperCode: `P${++code}`, ...overrides });

beforeAll(async () => {
  t = await startApp();
  editor = await t.createUser('content_manager');
  admin = await t.createUser('administrator');
  student = await t.createUser('student');
  c = await createCatalogue(editor.api);
});
afterAll(() => t?.stop());

const create = async (input = unique()) =>
  (await editor.api.post('/admin/papers').send(input).expect(201)).body.data;
const upload = (id: string, body: Buffer, options = {}, kind = 'question_paper') =>
  editor.api
    .put(`/admin/papers/${id}/files/${kind}`)
    .attach('file', body, { filename: 'paper.pdf', contentType: 'application/pdf', ...options });

describe('paper metadata', () => {
  it('detects duplicates, ignoring case, and allows real variants', async () => {
    await create(c.input({ paperCode: 'Dup' }));
    const again = await editor.api
      .post('/admin/papers')
      .send(c.input({ paperCode: 'dup' }))
      .expect(409);
    expect(again.body.error.code).toBe('DUPLICATE_PAPER');
    await create(c.input({ paperCode: 'dup', language: 'si' }));
  });

  it('refuses references that do not belong together', async () => {
    const mismatch = await editor.api
      .post('/admin/papers')
      .send(unique({ curriculumId: c.otherCurriculum.id }))
      .expect(422);
    expect(mismatch.body.error.details[0].path).toBe('curriculumId');
    // The database holds the same line without the service.
    const paper = await create();
    await expect(
      t.db.query(`UPDATE papers SET curriculum_id = $1 WHERE id = $2`, [
        c.otherCurriculum.id,
        paper.id,
      ]),
    ).rejects.toThrow('fk_papers_curriculum_board');
  });

  it('prevents lost updates', async () => {
    const paper = await create();
    const body = unique({ version: paper.version, title: 'First edit' });
    await editor.api.put(`/admin/papers/${paper.id}`).send(body).expect(200);
    await editor.api
      .put(`/admin/papers/${paper.id}`)
      .send({ ...body, title: 'Stale' })
      .expect(409);
  });

  it('protects catalogue entries that are in use', async () => {
    const used = await editor.api.delete(`/subjects/${c.subject.id}`).expect(409);
    expect(used.body.error.code).toBe('IN_USE');
    const taken = await editor.api
      .post('/subjects')
      .send({ name: 'X', slug: c.subject.slug })
      .expect(422);
    expect(taken.body.error.details[0].path).toBe('slug');
  });
});

describe('uploads', () => {
  it.each([
    ['wrong signature', Buffer.from('<script>%%EOF'), {}],
    ['wrong extension', makePdf(), { filename: 'x.html' }],
    ['wrong MIME type', makePdf(), { contentType: 'text/html' }],
  ])('rejects a file with %s', async (_name, body, options) => {
    const { id } = await create();
    const response = await upload(id, body, options).expect(422);
    expect(response.body.error.code).toBe('INVALID_FILE');
  });

  it('enforces the size limit', async () => {
    const { id } = await create();
    const response = await upload(id, Buffer.concat([makePdf(), Buffer.alloc(1024 * 1024)]));
    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('rejects the same file on another paper and keeps nothing behind', async () => {
    const [a, b] = [await create(), await create()];
    const pdf = makePdf();
    await upload(a.id, pdf).expect(200);
    const response = await upload(b.id, pdf).expect(409);
    expect(response.body.error.code).toBe('DUPLICATE_FILE');
    expect((await editor.api.get(`/admin/papers/${b.id}`)).body.data.files).toHaveLength(0);
  });

  it('erases replaced files from storage', async () => {
    const { id } = await create();
    await upload(id, makePdf()).expect(200);
    const { url } = (
      await editor.api.post(`/admin/papers/${id}/files/question_paper/preview`).expect(200)
    ).body.data;
    await t.http().get(url).expect(200);
    await upload(id, makePdf()).expect(200);
    await t.http().get(url).expect(404);
    const rows = await t.db.query(
      `SELECT purged_at FROM paper_files WHERE paper_id = $1 AND deleted_at IS NOT NULL`,
      [id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].purged_at).not.toBeNull();
  });
});

describe('review workflow', () => {
  const step = (user: typeof editor, id: string, name: string, body = {}) =>
    user.api.post(`/admin/papers/${id}/${name}`).send(body);

  it('cannot skip steps', async () => {
    const { id } = await create();
    await step(editor, id, 'submit').expect(409); // No file yet.
    await upload(id, makePdf()).expect(200);
    await step(admin, id, 'publish').expect(409);
    await step(admin, id, 'review', { decision: 'approve' }).expect(409);
    await step(editor, id, 'submit').expect(200);
    await step(editor, id, 'review', { decision: 'approve' }).expect(403);
    await step(admin, id, 'review', { decision: 'request_changes' }).expect(422);
    await step(admin, id, 'review', { decision: 'request_changes', notes: 'Blurry' }).expect(200);
    await step(admin, id, 'publish').expect(409);
    await expect(
      t.db.query(`UPDATE papers SET status = 'published', published_at = now() WHERE id = $1`, [
        id,
      ]),
    ).rejects.toThrow('ck_papers_published_requires_approval');
  });

  it('needs a second person', async () => {
    const paper = (await admin.api.post('/admin/papers').send(unique()).expect(201)).body.data;
    await upload(paper.id, makePdf()).expect(200);
    await step(admin, paper.id, 'submit').expect(200);
    await step(admin, paper.id, 'review', { decision: 'approve' }).expect(403);
  });

  it('discards approval when an approved draft changes', async () => {
    const input = unique();
    const { id } = await create(input);
    await upload(id, makePdf()).expect(200);
    await step(editor, id, 'submit').expect(200);
    const { body } = await step(admin, id, 'review', { decision: 'approve' }).expect(200);
    await editor.api
      .put(`/admin/papers/${id}`)
      .send({ ...input, title: 'Changed', version: body.data.version })
      .expect(200);
    await step(admin, id, 'publish').expect(409);
  });

  it('freezes published papers and removes withdrawn ones from view', async () => {
    const input = unique();
    const { id, slug } = await publishPaper(editor.api, admin.api, input);
    await t.client().get(`/papers/${slug}`).expect(200);
    const { version } = (await editor.api.get(`/admin/papers/${id}`)).body.data;
    await editor.api
      .put(`/admin/papers/${id}`)
      .send({ ...input, version })
      .expect(409);
    await upload(id, makePdf()).expect(409);
    await admin.api.delete(`/admin/papers/${id}`).expect(409);
    await step(admin, id, 'archive').expect(200);
    await t.client().get(`/papers/${slug}`).expect(404);
    await admin.api.delete(`/admin/papers/${id}`).expect(204);
    await admin.api.get(`/admin/papers/${id}`).expect(404);
    await create(input); // A deleted paper no longer blocks its replacement.
  });
});

describe('reading papers', () => {
  it('hides restricted and draft papers', async () => {
    const draft = await create();
    const members = await publishPaper(editor.api, admin.api, unique({ visibility: 'registered' }));
    const staff = await publishPaper(editor.api, admin.api, unique({ visibility: 'staff' }));
    const status = async (api: typeof editor.api, slug: string) =>
      (await api.get(`/papers/${slug}`)).status;
    expect(await status(student.api, draft.slug)).toBe(404);
    expect(await status(t.client(), members.slug)).toBe(404);
    expect(await status(student.api, members.slug)).toBe(200);
    expect(await status(student.api, staff.slug)).toBe(404);
    expect(await status(editor.api, staff.slug)).toBe(200);
    await student.api.post(`/papers/${staff.id}/file-access`).send({}).expect(404);
    await student.api.put(`/bookmarks/${draft.id}`).expect(404);
  });

  it('issues download links to signed-in readers and records them', async () => {
    const { id } = await publishPaper(editor.api, admin.api, unique());
    await t.client().post(`/papers/${id}/file-access`).send({}).expect(401);
    const { url } = (
      await student.api
        .post(`/papers/${id}/file-access`)
        .send({ disposition: 'attachment' })
        .expect(200)
    ).body.data;
    const file = await t.http().get(url).buffer().expect(200);
    expect(file.get('Content-Type')).toBe('application/pdf');
    expect(file.get('Content-Disposition')).toMatch(/^attachment/);
    expect(file.get('Cache-Control')).toBe('private, no-store');
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    await t.http().get(url).set('Range', 'bytes=0-4').expect(206);
    await t.http().get(`${url}x`).expect(404);

    const history = await student.api.get('/downloads').expect(200);
    expect(history.body.data[0].paper.id).toBe(id);
    const logs = await admin.api
      .get(`/admin/audit-logs?action=file.downloaded&entityId=${id}`)
      .expect(200);
    expect(logs.body.data[0].actor.id).toBe(student.id);
  });

  it('withholds marking schemes until release', async () => {
    const { id, slug } = await publishPaper(editor.api, admin.api, unique(), true);
    const access = () =>
      student.api.post(`/papers/${id}/file-access`).send({ kind: 'marking_scheme' });
    expect((await t.client().get(`/papers/${slug}`)).body.data.hasMarkingScheme).toBe(false);
    await access().expect(404);
    await editor.api
      .patch(`/admin/papers/${id}/marking-scheme`)
      .send({ released: true })
      .expect(403);
    await admin.api
      .patch(`/admin/papers/${id}/marking-scheme`)
      .send({ released: true })
      .expect(200);
    await access().expect(200);
  });

  it('keeps each student’s library private and handles withdrawn papers', async () => {
    const reader = await t.createUser('student');
    const { id } = await publishPaper(editor.api, admin.api, unique());
    for (let i = 0; i < 2; i++) {
      await reader.api.put(`/bookmarks/${id}`).expect(204);
      await reader.api.post(`/papers/${id}/views`).expect(204);
    }
    const total = async (api: typeof editor.api, path: string) =>
      (await api.get(path).expect(200)).body.meta.total;
    expect(await total(reader.api, '/bookmarks')).toBe(1);
    expect(await total(reader.api, '/views')).toBe(1);
    expect(await total(admin.api, '/bookmarks')).toBe(0);
    await admin.api.post(`/admin/papers/${id}/archive`).expect(200);
    await admin.api.delete(`/admin/papers/${id}`).expect(204);
    const { body } = await reader.api.get('/bookmarks').expect(200);
    expect(body.data[0]).toMatchObject({ paper: null, paperTitle: expect.any(String) });
    await reader.api.delete(`/bookmarks/${id}`).expect(204);
    expect(await total(reader.api, '/bookmarks')).toBe(0);
  });
});

describe('search', () => {
  const titles = async (query: string) => {
    const { body } = await t.client().get(`/papers?${query}`).expect(200);
    return (body.data as { title: string }[]).map((paper) => paper.title);
  };

  it('finds by keyword, related names, filters and order', async () => {
    await publishPaper(
      editor.api,
      admin.api,
      unique({ title: 'Zeta optics', subjectId: c.subject.id, examinationYearId: c.y2020.id }),
    );
    await publishPaper(
      editor.api,
      admin.api,
      unique({ title: 'Alpha empires', subjectId: c.otherSubject.id }),
    );
    expect(await titles('q=opti')).toEqual(['Zeta optics']);
    expect(await titles('q=history')).toEqual(['Alpha empires']);
    expect(await titles('q=physics+2020')).toEqual(['Zeta optics']);
    expect(await titles('subject=history&year=2019')).toEqual(['Alpha empires']);
    expect(await titles('subject=history&year=2020')).toEqual([]);
    expect(await titles('sort=title&pageSize=1')).toEqual(['Alpha empires']);
    expect(await titles('sort=year_desc&pageSize=1')).toEqual(['Zeta optics']);

    // Renaming a subject updates the index of its papers.
    await editor.api
      .put(`/subjects/${c.otherSubject.id}`)
      .send({ name: 'Antiquity', slug: 'history' })
      .expect(200);
    expect(await titles('q=antiquity')).toEqual(['Alpha empires']);
  });

  it('survives hostile and invalid input', async () => {
    expect(await titles(`q=${encodeURIComponent(`'); DROP TABLE papers; --`)}`)).toEqual([]);
    expect(await titles(`q=${encodeURIComponent(`' | !&:*`)}`)).toEqual([]);
    await t
      .client()
      .get(`/papers?subject=${encodeURIComponent(`x' OR 1=1`)}`)
      .expect(422);
    await t.client().get('/papers?pageSize=5000').expect(422);
    await t.client().get('/papers?sort=password').expect(422);
  });
});

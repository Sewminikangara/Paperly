import { expect, type Page, test } from '@playwright/test';
import { ADMIN, emailedLink, expectAccessible, signIn } from './helpers';

// One story told in order: staff publish a paper, then a student finds and uses it.
test.describe.configure({ mode: 'serial' });

const student = { email: 'student@example.test', password: 'a long student passphrase' };
const pdf = (text: string) => ({
  name: `${text}.pdf`,
  mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.7\n% ${text}\n%%EOF\n`),
});

async function add(page: Page, path: string, kind: string, name: string, board?: string) {
  await page.goto(`/admin/${path}`);
  await page.getByRole('button', { name: `Add ${kind}` }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill(name);
  if (path === 'grades') await dialog.getByLabel('Order').fill('12');
  if (board) await dialog.getByLabel('Board').selectOption(board);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeVisible();
}

test('an administrator sets up the catalogue', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL('/dashboard');
  await add(page, 'subjects', 'subject', 'Physics');
  await add(page, 'grades', 'grade', 'Grade 12');
  await add(page, 'categories', 'paper type', 'Past paper');
  await add(page, 'boards', 'board', 'Example Board');
  await add(page, 'curriculums', 'curriculum', 'National', 'Example Board');
  await add(page, 'examinations', 'examination', 'Advanced Level', 'Example Board');
  await page.getByRole('button', { name: 'Years of Advanced Level' }).click();
  await page.getByRole('dialog').getByLabel('Year').fill('2019');
  await page.getByRole('button', { name: 'Add year' }).click();
  await expect(page.getByRole('button', { name: 'Remove 2019' })).toBeVisible();
});

test('an administrator uploads, reviews and publishes a paper', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL('/dashboard');
  await page.goto('/admin/papers/new');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByText('Enter a title')).toBeVisible();

  await page.getByLabel('Title').fill('Physics 2019 structured questions');
  await page.getByLabel('Subject').selectOption('Physics');
  await page.getByLabel('Grade').selectOption('Grade 12');
  await page.getByLabel('Examination', { exact: true }).selectOption('Advanced Level');
  await page.getByLabel('Examination year').selectOption('2019');
  await page.getByLabel('Curriculum').selectOption('National');
  await page.getByLabel('Paper type').selectOption('Past paper');
  await page.getByRole('button', { name: 'Create draft' }).click();

  await expect(page.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  await page
    .getByLabel('Question paper PDF')
    .setInputFiles({ ...pdf('x'), buffer: Buffer.from('not a pdf') });
  await expect(page.getByText('The file content is not a PDF.')).toBeVisible();
  await page.getByLabel('Question paper PDF').setInputFiles(pdf('question-paper'));
  await expect(page.getByText('question-paper.pdf')).toBeVisible();
  await page.getByLabel('Marking scheme PDF').setInputFiles(pdf('answers'));
  await expect(page.getByText('answers.pdf')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Submit for review' }).click();
  await page.goto('/admin/review');
  await page.getByRole('link', { name: 'Physics 2019 structured questions' }).click();
  await page.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Published', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Release to students' }).click();
  await expect(page.getByText('Released', { exact: true })).toBeVisible();
});

test('a visitor registers and confirms their email', async ({ page }) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your name')).toBeVisible();
  await page.getByLabel('Name').fill('Sam Student');
  await page.getByLabel('Email').fill(student.email);
  await page.getByLabel('Password').fill(student.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();

  await signIn(page, student);
  await expect(page.getByText('Confirm your email address before signing in.')).toBeVisible();
  await page.goto(await emailedLink(student.email, '/verify-email'));
  await page.getByRole('button', { name: 'Confirm email address' }).click();
  await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();
});

test('a guest searches and filters, then signs in to open the paper', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('main').getByLabel('Search papers').fill('physics struct');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('link', { name: 'Physics 2019 structured questions' })).toBeVisible();

  await page.goto('/papers');
  await page.getByLabel('Subject').selectOption('Physics');
  await page.getByLabel('Year').selectOption('2019');
  await page.getByRole('button', { name: 'Show results' }).click();
  await expect(page).toHaveURL(/subject=physics/);
  await expect(page.getByText('1 paper', { exact: true })).toBeVisible();
  await page.getByLabel('Language code').fill('fr');
  await page.getByRole('button', { name: 'Show results' }).click();
  await expect(page.getByRole('heading', { name: 'No papers match' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear search and filters' }).click();

  await page.getByRole('link', { name: 'Physics 2019 structured questions' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to open this paper' })).toBeVisible();
  await expect(page.getByRole('button', { name: /download/i })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(student.email);
  await page.getByLabel('Password').fill(student.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/papers\/physics-2019/);
  await expect(page.getByRole('button', { name: 'Download question paper' })).toBeVisible();
});

test('a student bookmarks, views and downloads', async ({ page }) => {
  await signIn(page, student);
  await expect(page).toHaveURL('/dashboard');
  await page.goto('/papers');
  await page.getByRole('link', { name: 'Physics 2019 structured questions' }).click();
  await page.getByRole('button', { name: 'Bookmark' }).click();
  await expect(page.getByRole('button', { name: 'Remove bookmark' })).toBeVisible();

  const framed = page.waitForResponse((response) => response.url().includes('/api/v1/files/'));
  await page.getByRole('button', { name: 'View question paper' }).click();
  expect((await framed).status()).toBe(200);
  await expect(page.getByTitle('Viewer: question paper')).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download marking scheme' }).click();
  expect((await downloading).suggestedFilename()).toMatch(/^physics-2019.*-marking-scheme\.pdf$/);

  for (const path of ['bookmarks', 'recent', 'downloads']) {
    await page.goto(`/dashboard/${path}`);
    await expect(
      page.getByRole('link', { name: 'Physics 2019 structured questions' }),
    ).toBeVisible();
    await expectAccessible(page);
  }
});

test('a student cannot reach the admin area', async ({ page }) => {
  await signIn(page, student);
  await expect(page).toHaveURL('/dashboard');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: /could not find/i })).toBeVisible();
  const response = await page.request.get('/api/v1/admin/users');
  expect(response.status()).toBe(403);
});

test('a student resets a forgotten password and signs out', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(student.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await page.goto(await emailedLink(student.email, '/reset-password'));
  const password = 'a brand new passphrase';
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('heading', { name: 'Password changed' })).toBeVisible();
  await signIn(page, { ...student, password });
  await expect(page.getByRole('heading', { name: 'Hello, Sam Student' })).toBeVisible();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in/);
});

test('an administrator suspends the student', async ({ page }) => {
  await signIn(page, ADMIN);
  await expect(page).toHaveURL('/dashboard');
  for (const path of [
    '',
    '/papers',
    '/files',
    '/users',
    '/audit-logs',
    '/settings',
    '/examinations',
  ]) {
    await page.goto(`/admin${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page);
  }
  await page.goto('/admin/users?q=student@example.test');
  await page.getByRole('button', { name: 'Suspend' }).click();
  await page.getByLabel('Reason').fill('End of test');
  await page.getByRole('button', { name: 'Suspend account' }).click();
  await expect(page.getByRole('cell', { name: 'Suspended' })).toBeVisible();
});

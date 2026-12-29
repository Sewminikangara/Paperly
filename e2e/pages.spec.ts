import { expect, test } from '@playwright/test';
import { expectAccessible } from './helpers';

const PAGES = [
  '/',
  '/papers',
  '/subjects',
  '/grades',
  '/examinations',
  '/search',
  '/search?q=nothing-matches-this',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/sign-in',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
];

for (const path of PAGES) {
  test(`${path} renders cleanly in both themes and on a phone`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(error.message));
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: /switch between/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expectAccessible(page);
    await page.setViewportSize({ width: 360, height: 740 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test('main navigation works on desktop and phone', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Subjects' }).click();
  await expect(page).toHaveURL('/subjects');
  await expect(nav.getByRole('link', { name: 'Subjects' })).toHaveAttribute('aria-current', 'page');
  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByRole('menuitem', { name: 'Grades' }).click();
  await expect(page).toHaveURL('/grades');
});

test('guests are sent to sign in and unknown pages say so', async ({ page }) => {
  await page.goto('/dashboard/bookmarks');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.goto('/admin/users');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.goto('/papers/does-not-exist');
  await expect(page.getByRole('heading', { name: /could not find/i })).toBeVisible();
});

test('responses carry security headers', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toMatch(
    /script-src 'self' 'nonce-[^']+' 'strict-dynamic';/,
  );
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-powered-by']).toBeUndefined();
});

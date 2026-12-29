import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const ADMIN = { email: 'admin@example.test', password: 'e2e administrator passphrase' };

export async function signIn(page: Page, { email, password }: { email: string; password: string }) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function emailedLink(to: string, path: string): Promise<string> {
  let link = '';
  await expect(async () => {
    const response = await fetch('http://127.0.0.1:4125/messages');
    const messages = (await response.json()) as { to: string; body: string }[];
    const mail = messages.findLast((item) => item.to === to && item.body.includes(path));
    link = /http:\/\/localhost:3100(\/\S+#token=[\w-]{43})/.exec(mail?.body ?? '')?.[1] ?? '';
    expect(link).not.toBe('');
  }).toPass({ timeout: 10_000 });
  return link;
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(
      ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const base = {
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgres://localhost/x',
  STORAGE_LOCAL_DIR: '/tmp/x',
  STORAGE_SIGNING_SECRET: 's'.repeat(32),
};
const production = {
  ...base,
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://paperly.test',
  SMTP_URL: 'smtp://mail.test',
  REDIS_URL: 'redis://redis.test',
  SCANNER_DRIVER: 'clamav',
  TRUST_PROXY_HOPS: '1',
};

describe('environment validation', () => {
  it('applies development defaults', () => {
    expect(parseEnv(base)).toMatchObject({
      COOKIE_SECURE: false,
      API_DOCS_ENABLED: true,
      TRUST_PROXY_HOPS: 0,
    });
  });

  it('is strict by default in production', () => {
    expect(parseEnv(production)).toMatchObject({ COOKIE_SECURE: true, API_DOCS_ENABLED: false });
  });

  it.each([
    ['WEB_ORIGIN', { WEB_ORIGIN: 'http://paperly.test' }],
    ['COOKIE_SECURE', { COOKIE_SECURE: 'false' }],
    ['TRUST_PROXY_HOPS', { TRUST_PROXY_HOPS: '' }],
    ['SMTP_URL', { SMTP_URL: '' }],
    ['REDIS_URL', { REDIS_URL: '' }],
    ['SCANNER_DRIVER', { SCANNER_DRIVER: 'none' }],
  ])('refuses an unsafe production %s', (name, override) => {
    expect(() => parseEnv({ ...production, ...override })).toThrow(name);
  });

  it('never prints values', () => {
    const secret = 'too-short-secret';
    try {
      parseEnv({ ...base, STORAGE_SIGNING_SECRET: secret });
      expect.unreachable();
    } catch (error) {
      expect(String(error)).toContain('STORAGE_SIGNING_SECRET');
      expect(String(error)).not.toContain(secret);
    }
  });
});

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RedisThrottlerStorage } from '../../src/security/redis-throttler.storage.js';
import { startApp, type TestApp } from './harness.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp({ RATE_LIMIT_AUTH_PER_MINUTE: '3' });
});
afterAll(() => t?.stop());

describe('rate limiting', () => {
  it('limits sign-in attempts per address and ignores spoofed entries', async () => {
    const attempt = (forwarded: string) =>
      t
        .client()
        .post('/auth/login')
        .set('X-Forwarded-For', forwarded)
        .send({ email: 'a@example.test', password: 'x' });
    // Only the last entry, added by our own proxy, counts.
    for (let i = 0; i < 3; i++) await attempt(`10.0.0.${i}, 203.0.113.9`).expect(401);
    const blocked = await attempt('10.0.0.99, 203.0.113.9').expect(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    await attempt('203.0.113.10').expect(401);
  });

  it.skipIf(!process.env.TEST_REDIS_URL)('shares counters through Redis', async () => {
    const [a, b] = [
      new RedisThrottlerStorage(process.env.TEST_REDIS_URL!),
      new RedisThrottlerStorage(process.env.TEST_REDIS_URL!),
    ];
    const key = randomUUID();
    await a.increment(key, 5000, 1);
    const second = await b.increment(key, 5000, 1);
    expect(second).toMatchObject({ totalHits: 2, isBlocked: true });
    a.onApplicationShutdown();
    b.onApplicationShutdown();
  });

  it('lets requests through when Redis is down', async () => {
    const storage = new RedisThrottlerStorage('redis://127.0.0.1:1');
    expect((await storage.increment('k', 1000, 1)).isBlocked).toBe(false);
    storage.onApplicationShutdown();
  });
});

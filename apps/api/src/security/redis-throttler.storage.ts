import { Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { Redis } from 'ioredis';

const INCREMENT = `
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return { hits, redis.call('PTTL', KEYS[1]) }`;

/**
 * Fixed-window counters shared by every API instance. If Redis is unreachable requests are allowed
 * and the failure is logged; per-account lockout, which lives in PostgreSQL, still applies.
 */
export class RedisThrottlerStorage implements ThrottlerStorage, OnApplicationShutdown {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly redis: Redis;

  constructor(url: string) {
    this.redis = new Redis(url, { maxRetriesPerRequest: 1, commandTimeout: 500 });
    this.redis.on('error', (error) => this.logger.error(`Redis unavailable: ${error.message}`));
  }

  async increment(key: string, ttl: number, limit: number) {
    try {
      const [totalHits, remaining] = (await this.redis.eval(
        INCREMENT,
        1,
        `paperly:throttle:${key}`,
        ttl,
      )) as [number, number];
      const seconds = Math.max(1, Math.ceil(remaining / 1000));
      return {
        totalHits,
        timeToExpire: seconds,
        isBlocked: totalHits > limit,
        timeToBlockExpire: totalHits > limit ? seconds : 0,
      };
    } catch {
      return { totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 };
    }
  }

  async ping(): Promise<void> {
    await this.redis.ping();
  }

  onApplicationShutdown(): void {
    this.redis.disconnect();
  }
}

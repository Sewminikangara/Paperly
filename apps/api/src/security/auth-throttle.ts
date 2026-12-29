import { seconds, Throttle } from '@nestjs/throttler';
import { getEnv } from '../config/env.js';

/** Stricter per-IP limit for endpoints that check credentials or send email. */
export const AuthThrottle = () =>
  Throttle({ default: { limit: () => getEnv().RATE_LIMIT_AUTH_PER_MINUTE, ttl: seconds(60) } });

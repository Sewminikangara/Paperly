import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { seconds, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from '../config/env.js';
import { AccessGuard } from './access.guard.js';
import { CsrfGuard } from './csrf.guard.js';
import { RedisThrottlerStorage } from './redis-throttler.storage.js';
import { SessionService } from './session.service.js';

@Global()
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ limit: env.RATE_LIMIT_PER_MINUTE, ttl: seconds(60) }],
        ...(env.REDIS_URL && { storage: new RedisThrottlerStorage(env.REDIS_URL) }),
      }),
    }),
  ],
  providers: [
    SessionService,
    // Order matters: cheap rejections run before the session lookup.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [SessionService],
})
export class SecurityModule {}

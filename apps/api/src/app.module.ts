import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { AllExceptionsFilter } from './common/exception.filter.js';
import { EnvModule } from './config/env.module.js';
import { ENV, type Env } from './config/env.js';
import { dataSourceOptions } from './database/data-source.js';
import { MailModule } from './mail/mail.service.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { LibraryModule } from './modules/library/library.module.js';
import { PapersModule } from './modules/papers/papers.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { TaxonomyModule } from './modules/taxonomy/taxonomy.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { SecurityModule } from './security/security.module.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [
    EnvModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (_request, response) => {
            const id = randomUUID();
            response.setHeader('X-Request-Id', id);
            return id;
          },
          // Log an explicit allow-list: no headers, cookies, bodies or signed file links.
          serializers: {
            req: (request: { id: string; method: string; url: string }) => ({
              id: request.id,
              method: request.method,
              url: request.url.replace(/(\/files\/)[^/?]+/, '$1[redacted]'),
            }),
            res: (response: { statusCode: number }) => ({ statusCode: response.statusCode }),
          },
          autoLogging: { ignore: (request) => request.url?.startsWith('/api/health') ?? false },
          ...(env.NODE_ENV === 'development' && {
            transport: { target: 'pino-pretty', options: { singleLine: true } },
          }),
        },
      }),
    }),
    TypeOrmModule.forRootAsync({ inject: [ENV], useFactory: dataSourceOptions }),
    SecurityModule,
    AuditModule,
    SettingsModule,
    MailModule,
    StorageModule,
    AuthModule,
    UsersModule,
    TaxonomyModule,
    PapersModule,
    LibraryModule,
    AdminModule,
    HealthModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}

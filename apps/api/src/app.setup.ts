import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { sessionCookieName } from './security/session-cookie.js';

const DOCS_PATH = '/api/docs';

/** HTTP configuration shared by the server, the tests and the OpenAPI export. */
export function configureApp(app: NestExpressApplication, env: Env): void {
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [env.WEB_ORIGIN], credentials: true });
  app.enableShutdownHooks();

  const strict = helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    referrerPolicy: { policy: 'no-referrer' },
  });
  const forDocs = helmet({ contentSecurityPolicy: false });
  app.use((...args: Parameters<typeof strict>) =>
    (env.API_DOCS_ENABLED && args[0].url?.startsWith(DOCS_PATH) ? forDocs : strict)(...args),
  );
  app.use(cookieParser());

  if (env.API_DOCS_ENABLED) SwaggerModule.setup(DOCS_PATH, app, () => createOpenApi(app, env));
}

export function createOpenApi(app: NestExpressApplication, env: Env): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Paperly API')
    .setDescription(
      'Successful responses wrap their payload in `data`; lists add `meta`. Errors use `error`. ' +
        'Routes marked with a cookie requirement need a session; `x-access` lists the permissions.',
    )
    .setVersion('1')
    .addCookieAuth(sessionCookieName(env))
    .build();
  return SwaggerModule.createDocument(app, config);
}

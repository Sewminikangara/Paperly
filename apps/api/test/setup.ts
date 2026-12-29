import 'reflect-metadata';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  WEB_ORIGIN: 'http://web.test',
  TRUST_PROXY_HOPS: '1',
  STORAGE_LOCAL_DIR: join(tmpdir(), `paperly-test-${process.pid}`),
  STORAGE_SIGNING_SECRET: 'test-signing-secret-test-signing-secret',
  MAX_UPLOAD_MB: '1',
});
process.env.DATABASE_URL ??= 'postgres://unset-in-unit-tests';

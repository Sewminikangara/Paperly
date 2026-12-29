import 'reflect-metadata';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** Writes docs/openapi.json. Preview mode builds the route table without touching any service. */
Object.assign(process.env, {
  NODE_ENV: 'test',
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgres://unused',
  STORAGE_LOCAL_DIR: '/nonexistent',
  STORAGE_SIGNING_SECRET: 'x'.repeat(32),
});
const { AppModule } = await import('../app.module.js');
const { configureApp, createOpenApi } = await import('../app.setup.js');
const { getEnv } = await import('../config/env.js');

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  preview: true,
  logger: false,
});
configureApp(app, getEnv());
const target = resolve(import.meta.dirname, '../../../../docs/openapi.json');
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(createOpenApi(app, getEnv()), null, 2)}\n`);
console.log(`Wrote ${target}`);
await app.close();
process.exit(0);

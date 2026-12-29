import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { FileService } from '../modules/papers/file.service.js';
import { SessionService } from '../security/session.service.js';

/** Idempotent housekeeping. Schedule it daily; see docs/DEPLOYMENT_GUIDE.md. */
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const expired = await app.get(SessionService).deleteExpired();
  const purged = await app.get(FileService).purgeDeleted();
  console.log(`Removed ${expired} expired sessions and tokens, purged ${purged} deleted files`);
} finally {
  await app.close();
}

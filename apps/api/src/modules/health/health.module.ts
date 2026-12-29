import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Logger,
  Module,
  Res,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { z } from 'zod';
import { Endpoint } from '../../common/endpoint.js';
import { STORAGE, type StorageDriver } from '../../storage/storage.driver.js';

const state = z.enum(['up', 'down']);

@ApiTags('Health')
@SkipThrottle()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly db: DataSource,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  @Get('live')
  @Endpoint({
    summary: 'The process is running',
    access: 'public',
    response: z.object({ status: z.literal('up') }),
  })
  live() {
    return { data: { status: 'up' } };
  }

  @Get('ready')
  @Endpoint({
    summary: 'Dependencies are reachable and migrations are applied (503 otherwise)',
    access: 'public',
    response: z.object({ status: state, database: state, migrations: state, storage: state }),
  })
  async ready(@Res({ passthrough: true }) response: Response) {
    const [database, migrations, storage] = await Promise.all([
      this.probe('database', () => this.db.query('SELECT 1')),
      this.probe('migrations', async () => {
        if (await this.db.showMigrations()) throw new Error('Pending migrations');
      }),
      this.probe('storage', () => this.storage.check()),
    ]);
    const status = [database, migrations, storage].every((value) => value === 'up') ? 'up' : 'down';
    if (status === 'down') response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { data: { status, database, migrations, storage } };
  }

  private async probe(name: string, check: () => Promise<unknown>): Promise<'up' | 'down'> {
    try {
      await check();
      return 'up';
    } catch (err) {
      this.logger.warn({ err, dependency: name }, 'Readiness probe failed');
      return 'down';
    }
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}

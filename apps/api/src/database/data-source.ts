import { DataSource, type DataSourceOptions } from 'typeorm';
import type { Env } from '../config/env.js';
import { entities } from './entities/index.js';
import { migrations } from './migrations/index.js';
import { SnakeNamingStrategy } from './naming-strategy.js';

/** Schema changes only ever happen through migrations; `synchronize` stays off everywhere. */
export function dataSourceOptions(
  env: Pick<Env, 'DATABASE_URL' | 'DATABASE_SSL' | 'DATABASE_POOL_MAX'>,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    ssl: env.DATABASE_SSL ? { rejectUnauthorized: true } : false,
    poolSize: env.DATABASE_POOL_MAX,
    entities,
    migrations,
    migrationsTableName: 'schema_migrations',
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
    migrationsRun: false,
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    extra: { statement_timeout: 15_000, connectionTimeoutMillis: 5_000 },
  };
}

export const createDataSource = (env: Parameters<typeof dataSourceOptions>[0]) =>
  new DataSource(dataSourceOptions(env));

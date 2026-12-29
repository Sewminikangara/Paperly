/** Wipes the e2e database, migrates it, creates the first administrator and starts the API. */
import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import pg from 'pg';

const url = process.env.E2E_DATABASE_URL;
if (!new URL(url).pathname.includes('e2e'))
  throw new Error('Refusing to wipe a database whose name does not contain "e2e"');

const client = new pg.Client(url);
await client.connect();
await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
await client.end();

const storage = new URL('../test-results/e2e-storage', import.meta.url).pathname;
rmSync(storage, { recursive: true, force: true });
const env = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: url,
  API_PORT: '4100',
  WEB_ORIGIN: 'http://localhost:3100',
  LOG_LEVEL: 'warn',
  // Every simulated user shares one address. The integration suite tests the real limits.
  RATE_LIMIT_AUTH_PER_MINUTE: '200',
  RATE_LIMIT_PER_MINUTE: '5000',
  STORAGE_LOCAL_DIR: storage,
  STORAGE_SIGNING_SECRET: 'e2e-only-signing-secret-e2e-only-signing',
  SMTP_URL: 'smtp://127.0.0.1:4126',
  PAPERLY_ADMIN_PASSWORD: 'e2e administrator passphrase',
};
const run = (...args) => execFileSync('node', args, { env, stdio: 'inherit' });
run('apps/api/dist/cli/db.js', 'up');
run('apps/api/dist/cli/create-admin.js', '--email', 'admin@example.test', '--name', 'Robin Admin');
const api = spawn('node', ['apps/api/dist/main.js'], { env, stdio: 'inherit' });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => api.kill(signal));
api.on('exit', (code) => process.exit(code ?? 0));

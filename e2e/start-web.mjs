/** Builds the web app against the e2e API and runs its standalone output, as the container does. */
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';

const env = {
  ...process.env,
  NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1',
  API_INTERNAL_URL: 'http://127.0.0.1:4100',
  SUPPORT_EMAIL: 'help@example.test',
  PORT: '3100',
  HOSTNAME: 'localhost',
};
// E2E_REUSE_BUILD=1 skips the build. Only use it when the web app has not changed.
if (!process.env.E2E_REUSE_BUILD) {
  execFileSync('npm', ['run', 'build', '-w', '@paperly/web'], { env, stdio: 'inherit' });
  rmSync('.e2e-web', { recursive: true, force: true });
  cpSync('apps/web/.next/standalone', '.e2e-web', { recursive: true, verbatimSymlinks: true });
  cpSync('apps/web/.next/static', '.e2e-web/apps/web/.next/static', { recursive: true });
  // This build points at the e2e API, so make sure `npm start` asks for a proper one.
  rmSync('apps/web/.next/BUILD_ID', { force: true });
}

const web = spawn('node', ['.e2e-web/apps/web/server.js'], { env, stdio: 'inherit' });
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => web.kill(signal));
web.on('exit', (code) => process.exit(code ?? 0));

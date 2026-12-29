/**
 * Fails when a file that git would track looks like it contains a credential. A quick local guard;
 * CI also runs gitleaks over the full history.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PATTERNS = {
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  'AWS access key': /\b(AKIA|ASIA)[0-9A-Z]{16}\b/,
  'GitHub token': /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  'API key': /\bsk[-_](live|ant|proj)[-_][A-Za-z0-9_-]{16,}/,
  'Slack token': /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  'assigned secret': /^[A-Z_]*(SECRET|PASSWORD|TOKEN|ACCESS_KEY)[A-Z_]*=[^\s$#{<"'x][^\s]{11,}$/m,
};

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean);
const findings = [];
for (const file of files) {
  if (/(^|\/)\.env($|\.(?!example$))/.test(file)) findings.push(`${file}: environment file`);
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // Deleted but still in the index.
  }
  if (file === 'package-lock.json' || text.includes('\0')) continue;
  for (const [name, pattern] of Object.entries(PATTERNS)) {
    if (pattern.test(text)) findings.push(`${file}: ${name}`);
  }
}
if (findings.length) {
  console.error(`Possible secrets:\n${findings.join('\n')}`);
  process.exit(1);
}
console.log(`No secrets found in ${files.length} files`);

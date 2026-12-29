import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../../src/config/env.js';
import { LocalStorageDriver } from '../../src/storage/local.driver.js';
import { pdfProblem, safeFilename } from '../../src/storage/pdf.js';
import { S3StorageDriver } from '../../src/storage/s3.driver.js';
import { ClamAvScanner } from '../../src/storage/scanner.js';
import { contentDisposition } from '../../src/storage/storage.driver.js';

const pdf = Buffer.from('%PDF-1.7\nbody\n%%EOF\n');
const valid = { name: 'a.pdf', mimeType: 'application/pdf', body: pdf };

describe('PDF validation', () => {
  it('accepts a PDF', () => expect(pdfProblem(valid)).toBeNull());
  it.each([
    ['empty', { body: Buffer.alloc(0) }],
    ['extension', { name: 'a.pdf.exe' }],
    ['MIME type', { mimeType: 'text/html' }],
    ['signature', { body: Buffer.from('<html>%PDF-%%EOF') }],
    ['truncated', { body: Buffer.from('%PDF-1.7 cut') }],
  ])('rejects a bad file: %s', (_name, change) => {
    expect(pdfProblem({ ...valid, ...change })).toBeTypeOf('string');
  });
  it('sanitises file names', () => {
    expect(safeFilename('../../etc/pass\r\nwd.PDF')).toBe('passwd.pdf');
    expect(safeFilename('ගණිතය 2020.pdf')).toBe('ගණිතය 2020.pdf');
    expect(safeFilename('.pdf')).toBe('paper.pdf');
  });
  it('escapes the download header', () => {
    const header = contentDisposition('attachment', 'a"b\n.pdf');
    expect(header).not.toContain('\n');
    expect(header).toContain('filename="a_b_.pdf"');
  });
});

describe('local storage driver', () => {
  let dir: string;
  afterEach(async () => {
    vi.useRealTimers();
    if (dir) await rm(dir, { recursive: true, force: true });
  });
  const create = async () => {
    dir = await mkdtemp(join(tmpdir(), 'paperly-'));
    return new LocalStorageDriver(dir, 'k'.repeat(32), 60);
  };
  const request = { key: 'papers/a.pdf', filename: 'a.pdf', disposition: 'inline' } as const;
  const tokenOf = (url: string) => url.split('/').pop()!;

  it('stores privately and deletes', async () => {
    const driver = await create();
    await driver.put('papers/a.pdf', pdf);
    expect(await readFile(join(dir, 'papers/a.pdf'))).toEqual(pdf);
    expect((await stat(join(dir, 'papers/a.pdf'))).mode & 0o077).toBe(0);
    await driver.delete('papers/a.pdf');
    await expect(stat(join(dir, 'papers/a.pdf'))).rejects.toThrow();
  });

  it('refuses keys outside its root', async () => {
    await expect((await create()).put('../escape.pdf', pdf)).rejects.toThrow('escapes');
  });

  it('verifies only its own unexpired links', async () => {
    const driver = await create();
    const token = tokenOf((await driver.signedUrl(request)).url);
    expect(driver.verify(token)).toMatchObject(request);

    const [payload, signature] = token.split('.') as [string, string];
    const forged = Buffer.from(
      JSON.stringify({ ...request, key: 'papers/other.pdf', exp: Date.now() + 1e6 }),
    ).toString('base64url');
    expect(driver.verify(`${forged}.${signature}`)).toBeNull();
    expect(driver.verify(payload)).toBeNull();
    expect(new LocalStorageDriver(dir, 'z'.repeat(32), 60).verify(token)).toBeNull();

    vi.useFakeTimers({ now: Date.now() + 61_000 });
    expect(driver.verify(token)).toBeNull();
  });
});

describe('S3 storage driver', () => {
  it('signs expiring, private links without a network call', async () => {
    const env = parseEnv({
      WEB_ORIGIN: 'http://localhost',
      DATABASE_URL: 'postgres://x',
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'bucket',
      S3_REGION: 'eu-west-1',
      S3_ACCESS_KEY_ID: 'example-id',
      S3_SECRET_ACCESS_KEY: 'example-key',
      SIGNED_URL_TTL_SECONDS: '60',
    });
    const { url } = await new S3StorageDriver(env).signedUrl({
      key: 'papers/a.pdf',
      filename: 'a.pdf',
      disposition: 'attachment',
    });
    const params = new URL(url).searchParams;
    expect(params.get('X-Amz-Expires')).toBe('60');
    expect(params.get('X-Amz-Signature')).toBeTruthy();
    expect(params.get('response-content-disposition')).toContain('attachment');
    expect(url).not.toContain('example-key');
  });
});

describe('ClamAV scanner', () => {
  let server: Server;
  afterEach(() => server?.close());
  /** Speaks enough of clamd's INSTREAM protocol to check framing. */
  const clamd = (reply: string) =>
    new Promise<{ port: number; received: () => Buffer }>((resolve) => {
      let received = Buffer.alloc(0);
      server = createServer((socket) => {
        socket.on('data', (chunk: Buffer) => {
          received = Buffer.concat([received, chunk]);
          if (received.subarray(-4).equals(Buffer.alloc(4))) socket.end(reply);
        });
      }).listen(0, '127.0.0.1', () =>
        resolve({ port: (server.address() as { port: number }).port, received: () => received }),
      );
    });

  it.each([
    ['stream: OK\0', 'clean'],
    ['stream: Eicar-Test-Signature FOUND\0', 'infected'],
  ])('maps %j to %s', async (reply, expected) => {
    const { port, received } = await clamd(reply);
    expect(await new ClamAvScanner('127.0.0.1', port).scan(pdf)).toBe(expected);
    expect(received().subarray(0, 10).toString()).toBe('zINSTREAM\0');
    expect(received().readUInt32BE(10)).toBe(pdf.length);
  });

  it('fails closed on errors', async () => {
    const { port } = await clamd('INSTREAM size limit exceeded. ERROR\0');
    await expect(new ClamAvScanner('127.0.0.1', port).scan(pdf)).rejects.toThrow('Unexpected');
  });
});

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { constants } from 'node:fs';
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import type { SignedUrl } from '@paperly/shared';
import { z } from 'zod';
import type { SignedUrlRequest, StorageDriver } from './storage.driver.js';

const claimsSchema = z.object({
  key: z.string(),
  filename: z.string(),
  disposition: z.enum(['inline', 'attachment']),
  exp: z.number(),
});
type Claims = z.infer<typeof claimsSchema>;

/** Stores files in a private directory and serves them through HMAC-signed, expiring API links. */
export class LocalStorageDriver implements StorageDriver {
  readonly root: string;

  constructor(
    directory: string,
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {
    this.root = resolve(directory);
  }

  async put(key: string, body: Buffer): Promise<void> {
    const target = this.pathOf(key);
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, body, { mode: 0o600, flag: 'wx' });
      await rename(temporary, target);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }

  async signedUrl(request: SignedUrlRequest): Promise<SignedUrl> {
    const exp = Date.now() + this.ttlSeconds * 1000;
    const { key, filename, disposition } = request;
    const payload = Buffer.from(
      JSON.stringify({ key, filename, disposition, exp } satisfies Claims),
    ).toString('base64url');
    return {
      url: `/api/v1/files/${payload}.${this.sign(payload)}`,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  async check(): Promise<void> {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    await access(this.root, constants.R_OK | constants.W_OK);
  }

  /** Returns the claims of a link this driver issued, or null if it is forged or expired. */
  verify(token: string): Claims | null {
    const [payload, signature, ...rest] = token.split('.');
    if (!payload || !signature || rest.length) return null;
    const expected = Buffer.from(this.sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const claims = claimsSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
    return claims.exp > Date.now() ? claims : null;
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.secret)
      .update(`paperly.file.v1.${payload}`)
      .digest('base64url');
  }

  private pathOf(key: string): string {
    const path = join(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error('Storage key escapes the storage root');
    return path;
  }
}

import { createHash, randomBytes } from 'node:crypto';

export const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

/** 256-bit random token, base64url encoded (43 characters). */
export const randomToken = () => randomBytes(32).toString('base64url');

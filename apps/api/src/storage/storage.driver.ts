import type { SignedUrl } from '@paperly/shared';

export interface SignedUrlRequest {
  key: string;
  filename: string;
  disposition: 'inline' | 'attachment';
}

/** Private object storage. Implementations must never make an object publicly readable. */
export interface StorageDriver {
  put(key: string, body: Buffer): Promise<void>;
  delete(key: string): Promise<void>;
  /** Issues a short-lived link. Callers must authorise the user first. */
  signedUrl(request: SignedUrlRequest): Promise<SignedUrl>;
  /** Rejects when the backing store cannot be reached. */
  check(): Promise<void>;
}
export const STORAGE = Symbol('STORAGE');

/** RFC 6266 header with an ASCII fallback and a UTF-8 name. */
export function contentDisposition(disposition: string, filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { SignedUrl } from '@paperly/shared';
import type { Env } from '../config/env.js';
import { contentDisposition, type SignedUrlRequest, type StorageDriver } from './storage.driver.js';

/** Any S3-compatible service. The bucket must block public access. */
export class S3StorageDriver implements StorageDriver {
  private readonly bucket: string;
  private readonly ttlSeconds: number;

  constructor(
    env: Env,
    private readonly client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      // Without explicit keys the SDK uses the platform's own identity (instance or task role).
      ...(env.S3_ACCESS_KEY_ID &&
        env.S3_SECRET_ACCESS_KEY && {
          credentials: {
            accessKeyId: env.S3_ACCESS_KEY_ID,
            secretAccessKey: env.S3_SECRET_ACCESS_KEY,
          },
        }),
    }),
  ) {
    this.bucket = env.S3_BUCKET!;
    this.ttlSeconds = env.SIGNED_URL_TTL_SECONDS;
  }

  async put(key: string, body: Buffer): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: 'application/pdf',
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async signedUrl({ key, filename, disposition }: SignedUrlRequest): Promise<SignedUrl> {
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentType: 'application/pdf',
        ResponseContentDisposition: contentDisposition(disposition, filename),
        ResponseCacheControl: 'private, no-store',
      }),
      { expiresIn: this.ttlSeconds },
    );
    return { url, expiresAt: new Date(Date.now() + this.ttlSeconds * 1000).toISOString() };
  }

  async check(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }
}

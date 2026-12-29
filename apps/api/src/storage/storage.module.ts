import { Controller, Get, Global, Inject, Module, Param, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Endpoint } from '../common/endpoint.js';
import { notFound } from '../common/errors.js';
import { ENV, type Env } from '../config/env.js';
import { LocalStorageDriver } from './local.driver.js';
import { S3StorageDriver } from './s3.driver.js';
import { ClamAvScanner, DisabledScanner, SCANNER } from './scanner.js';
import { contentDisposition, STORAGE, type StorageDriver } from './storage.driver.js';

/** Serves links signed by the local driver. With S3, links point at the bucket instead. */
@ApiTags('Files')
@Controller('files')
export class FilesController {
  constructor(@Inject(STORAGE) private readonly storage: StorageDriver) {}

  @Get(':token')
  @Endpoint({
    summary: 'Read a PDF through a signed, expiring link (local storage driver)',
    access: 'public',
    status: 200,
  })
  read(@Param('token') token: string, @Res() response: Response): Promise<void> {
    const driver = this.storage;
    const claims = driver instanceof LocalStorageDriver ? driver.verify(token) : null;
    if (!claims) throw notFound('File');
    // Allow the site's own viewer to frame the PDF; a stricter policy breaks browser PDF viewers.
    response.set({
      'Content-Security-Policy': "frame-ancestors 'self'",
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'private, no-store',
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDisposition(claims.disposition, claims.filename),
    });
    const { root } = driver as LocalStorageDriver;
    return new Promise((resolve, reject) => {
      response.sendFile(claims.key, { root, cacheControl: false }, (error) => {
        if (!error || response.headersSent) return resolve();
        response.removeHeader('Content-Disposition');
        reject(notFound('File'));
      });
    });
  }
}

@Global()
@Module({
  controllers: [FilesController],
  providers: [
    {
      provide: STORAGE,
      inject: [ENV],
      useFactory: (env: Env): StorageDriver =>
        env.STORAGE_DRIVER === 's3'
          ? new S3StorageDriver(env)
          : new LocalStorageDriver(
              env.STORAGE_LOCAL_DIR!,
              env.STORAGE_SIGNING_SECRET!,
              env.SIGNED_URL_TTL_SECONDS,
            ),
    },
    {
      provide: SCANNER,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.SCANNER_DRIVER === 'clamav'
          ? new ClamAvScanner(env.CLAMAV_HOST, env.CLAMAV_PORT)
          : new DisabledScanner(),
    },
  ],
  exports: [STORAGE, SCANNER],
})
export class StorageModule {}

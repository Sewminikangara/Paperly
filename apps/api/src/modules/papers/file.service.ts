import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { ScanStatus } from '@paperly/shared';
import { DataSource, IsNull, Not } from 'typeorm';
import { sha256 } from '../../common/crypto.js';
import { AppError } from '../../common/errors.js';
import { PaperFile } from '../../database/entities/index.js';
import { pdfProblem, safeFilename } from '../../storage/pdf.js';
import { type MalwareScanner, SCANNER, type ScanResult } from '../../storage/scanner.js';
import { STORAGE, type StorageDriver } from '../../storage/storage.driver.js';
import { SettingsService } from '../settings/settings.service.js';

export interface StoredPdf {
  storageKey: string;
  originalName: string;
  size: number;
  sha256: string;
  scanStatus: ScanStatus;
}

/** Validates, scans, stores and purges PDF objects. Knows nothing about paper workflow. */
@Injectable()
export class FileService {
  private readonly logger = new Logger(FileService.name);

  constructor(
    private readonly db: DataSource,
    private readonly settings: SettingsService,
    @Inject(STORAGE) private readonly storage: StorageDriver,
    @Inject(SCANNER) private readonly scanner: MalwareScanner,
  ) {}

  async store(file: Express.Multer.File | undefined): Promise<StoredPdf> {
    if (!file)
      throw new AppError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_FILE',
        'Choose a PDF to upload.',
      );
    // Multer decodes multipart file names as latin1.
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
    if (file.size > (await this.settings.maxUploadBytes()))
      throw new AppError(
        HttpStatus.PAYLOAD_TOO_LARGE,
        'FILE_TOO_LARGE',
        'The file is larger than the upload limit.',
      );
    const problem = pdfProblem({ name, mimeType: file.mimetype, body: file.buffer });
    if (problem) throw new AppError(HttpStatus.UNPROCESSABLE_ENTITY, 'INVALID_FILE', problem);

    const scanStatus = await this.scan(file.buffer);
    if (scanStatus === 'infected')
      throw new AppError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'FILE_REJECTED',
        'The malware scanner rejected this file.',
      );

    const id = randomUUID();
    const storageKey = `papers/${id.slice(0, 2)}/${id}.pdf`;
    await this.storage.put(storageKey, file.buffer);
    return {
      storageKey,
      originalName: safeFilename(name),
      size: file.size,
      sha256: sha256(file.buffer),
      scanStatus,
    };
  }

  signedUrl(file: PaperFile, filename: string, disposition: 'inline' | 'attachment') {
    return this.storage.signedUrl({ key: file.storageKey, filename, disposition });
  }

  /** Removes an object that never became part of a committed paper. */
  async discard(storageKey: string): Promise<void> {
    await this.storage
      .delete(storageKey)
      .catch((err: unknown) =>
        this.logger.error({ err, storageKey }, 'Orphaned object left behind'),
      );
  }

  /**
   * Deletes the objects of soft-deleted files. Runs after the database commit; anything that fails
   * stays marked and is retried by `npm run maintenance`.
   */
  async purgeDeleted(paperId?: string): Promise<number> {
    const files = await this.db.manager.find(PaperFile, {
      where: { deletedAt: Not(IsNull()), purgedAt: IsNull(), ...(paperId && { paperId }) },
      withDeleted: true,
      take: 500,
    });
    let purged = 0;
    for (const file of files) {
      try {
        await this.storage.delete(file.storageKey);
        await this.db.manager.update(PaperFile, file.id, { purgedAt: new Date() });
        purged += 1;
      } catch (err) {
        this.logger.error({ err, fileId: file.id }, 'Could not purge file, will retry');
      }
    }
    return purged;
  }

  private async scan(body: Buffer): Promise<ScanResult> {
    try {
      return await this.scanner.scan(body);
    } catch (err) {
      this.logger.error({ err }, 'Malware scanner unavailable');
      throw new AppError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'SERVICE_UNAVAILABLE',
        'The malware scanner is unavailable, so the file was not accepted. Try again later.',
      );
    }
  }
}

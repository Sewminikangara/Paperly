import { Inject, Injectable } from '@nestjs/common';
import { type Settings, settingsSchema, type SettingsUpdateInput } from '@paperly/shared';
import { DataSource } from 'typeorm';
import type { RequestContext } from '../../common/request-context.js';
import { ENV, type Env } from '../../config/env.js';
import { SystemSetting } from '../../database/entities/index.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class SettingsService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Defaults apply until an administrator stores a value, so no seed rows are needed. */
  async get(): Promise<Settings> {
    const rows = await this.db.manager.find(SystemSetting);
    return settingsSchema.parse({
      registrationEnabled: true,
      maxUploadMb: this.env.MAX_UPLOAD_MB,
      announcement: '',
      ...Object.fromEntries(rows.map((row) => [row.key, row.value])),
    });
  }

  async maxUploadBytes(): Promise<number> {
    const { maxUploadMb } = await this.get();
    return Math.min(maxUploadMb, this.env.MAX_UPLOAD_MB) * 1024 * 1024;
  }

  async update(changes: SettingsUpdateInput, ctx: RequestContext): Promise<Settings> {
    const entries = Object.entries(changes).filter(([, value]) => value !== undefined);
    if (entries.length) {
      await this.db.transaction(async (manager) => {
        for (const [key, value] of entries) {
          await manager.save(SystemSetting, { key, value, updatedById: ctx.user?.id ?? null });
        }
        await this.audit.record(
          ctx,
          {
            action: 'settings.updated',
            entityType: 'settings',
            metadata: Object.fromEntries(entries),
          },
          manager,
        );
      });
    }
    return this.get();
  }
}

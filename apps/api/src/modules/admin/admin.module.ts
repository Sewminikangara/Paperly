import { Controller, Get, Module, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  type AdminOverview,
  adminOverviewSchema,
  auditLogSchema,
  type AuditQuery,
  auditQuerySchema,
} from '@paperly/shared';
import { DataSource } from 'typeorm';
import { Endpoint } from '../../common/endpoint.js';
import { zod } from '../../common/zod.pipe.js';
import { AuditService } from '../audit/audit.service.js';

@ApiTags('Administration')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AuditService,
  ) {}

  @Get('overview')
  @Endpoint({
    summary: 'Headline figures for the admin dashboard',
    access: ['papers.manage', 'papers.review'],
    response: adminOverviewSchema,
  })
  async overview(): Promise<{ data: AdminOverview }> {
    const [row] = (await this.db.query(`
      SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM downloads WHERE created_at > now() - interval '30 days') AS downloads,
        (SELECT coalesce(sum(size), 0)::float8 FROM paper_files WHERE deleted_at IS NULL) AS bytes,
        count(*) FILTER (WHERE status = 'draft')::int AS draft,
        count(*) FILTER (WHERE status = 'published')::int AS published,
        count(*) FILTER (WHERE status = 'archived')::int AS archived,
        count(*) FILTER (WHERE review_status = 'pending')::int AS pending
      FROM papers WHERE deleted_at IS NULL`)) as [Record<string, number>];
    return {
      data: {
        papers: {
          draft: row.draft!,
          published: row.published!,
          archived: row.archived!,
          pendingReview: row.pending!,
        },
        users: row.users!,
        downloadsLast30Days: row.downloads!,
        storageBytes: row.bytes!,
      },
    };
  }

  @Get('audit-logs')
  @Endpoint({
    summary: 'Audit trail, newest first',
    access: ['audit.read'],
    query: auditQuerySchema,
    response: auditLogSchema,
    paginated: true,
  })
  auditLogs(@Query(zod(auditQuerySchema)) query: AuditQuery) {
    return this.audit.list(query);
  }
}

@Module({ controllers: [AdminController] })
export class AdminModule {}

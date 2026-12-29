import { Injectable } from '@nestjs/common';
import type { AuditLogEntry, AuditQuery, Paginated } from '@paperly/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { pageArgs, paginated } from '../../common/pagination.js';
import type { RequestContext } from '../../common/request-context.js';
import { AuditLog } from '../../database/entities/index.js';

interface AuditEvent {
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  /** For events where the actor is known but has no session yet, such as signing in. */
  actorId?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: DataSource) {}

  /** Pass the transaction's manager so the change and its record commit together. */
  async record(ctx: RequestContext, event: AuditEvent, manager: EntityManager = this.db.manager) {
    await manager.insert(AuditLog, {
      actorId: event.actorId ?? ctx.user?.id ?? null,
      action: event.action,
      entityType: event.entityType ?? null,
      entityId: event.entityId ?? null,
      metadata: (event.metadata ?? {}) as never,
      ip: ctx.ip,
      requestId: ctx.requestId,
    });
  }

  async list(query: AuditQuery): Promise<Paginated<AuditLogEntry>> {
    const [rows, total] = await this.db.manager.findAndCount(AuditLog, {
      where: {
        ...(query.action && { action: query.action }),
        ...(query.actorId && { actorId: query.actorId }),
        ...(query.entityId && { entityId: query.entityId }),
      },
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      ...pageArgs(query),
    });
    const data = rows.map((row) => ({
      id: row.id,
      action: row.action,
      actor: row.actor && { id: row.actor.id, email: row.actor.email },
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadata,
      ip: row.ip,
      createdAt: row.createdAt.toISOString(),
    }));
    return paginated(data, total, query);
  }
}

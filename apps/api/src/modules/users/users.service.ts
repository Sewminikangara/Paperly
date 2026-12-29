import { Injectable } from '@nestjs/common';
import {
  type AdminUser,
  type AdminUserQuery,
  type Paginated,
  PRIVILEGED_ROLES,
  type Profile,
  type ProfileUpdateInput,
  type RoleKey,
} from '@paperly/shared';
import { DataSource, type EntityManager } from 'typeorm';
import {
  conflict,
  forbidden,
  invalidField,
  isForeignKeyViolation,
  notFound,
} from '../../common/errors.js';
import { paginated } from '../../common/pagination.js';
import { can, type Principal, type RequestContext } from '../../common/request-context.js';
import { User, UserProfile } from '../../database/entities/index.js';
import { SessionService } from '../../security/session.service.js';
import { AuditService } from '../audit/audit.service.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DataSource,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  async profile(userId: string): Promise<Profile> {
    const user = await this.db.manager.findOneOrFail(User, {
      where: { id: userId },
      relations: { profile: true },
    });
    return {
      id: user.id,
      email: user.email,
      displayName: user.profile.displayName,
      gradeId: user.profile.gradeId,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async updateProfile(userId: string, input: ProfileUpdateInput): Promise<Profile> {
    try {
      await this.db.manager.update(UserProfile, userId, input);
    } catch (error) {
      if (isForeignKeyViolation(error)) throw invalidField('gradeId', 'Choose a grade');
      throw error;
    }
    return this.profile(userId);
  }

  async list(query: AdminUserQuery): Promise<Paginated<AdminUser>> {
    const qb = this.db.manager
      .createQueryBuilder(User, 'account')
      .innerJoinAndSelect('account.profile', 'profile');
    if (query.role) qb.andWhere('account.roleKey = :role', { role: query.role });
    if (query.status) qb.andWhere('account.status = :status', { status: query.status });
    if (query.q)
      qb.andWhere('(account.email ILIKE :term OR profile.displayName ILIKE :term)', {
        term: `%${query.q.replace(/[\\%_]/g, '\\$&')}%`,
      });
    const [users, total] = await qb
      .orderBy('account.createdAt', 'DESC')
      .addOrderBy('account.id', 'ASC')
      .offset((query.page - 1) * query.pageSize)
      .limit(query.pageSize)
      .getManyAndCount();
    return paginated(users.map(toAdminUser), total, query);
  }

  setRole(id: string, role: RoleKey, ctx: RequestContext): Promise<AdminUser> {
    return this.manage(id, ctx, 'user.role_changed', async (user, actor, manager) => {
      if (PRIVILEGED_ROLES.includes(role) && !can(actor, 'users.manage_privileged'))
        throw forbidden('Only a super administrator can grant that role.');
      const from = user.roleKey;
      if (from === 'super_administrator' && role !== from)
        await this.keepOneSuperAdmin(id, manager);
      await manager.update(User, id, { roleKey: role });
      return { from, to: role };
    });
  }

  suspend(id: string, reason: string, ctx: RequestContext): Promise<AdminUser> {
    return this.manage(id, ctx, 'user.suspended', async (user, _actor, manager) => {
      if (user.status === 'suspended')
        throw conflict('This account is already suspended.', 'INVALID_STATE');
      if (user.roleKey === 'super_administrator') await this.keepOneSuperAdmin(id, manager);
      await manager.update(User, id, { status: 'suspended' });
      await this.sessions.revokeAll(id, manager);
      return { reason };
    });
  }

  reactivate(id: string, ctx: RequestContext): Promise<AdminUser> {
    return this.manage(id, ctx, 'user.reactivated', async (user, _actor, manager) => {
      if (user.status === 'active')
        throw conflict('This account is already active.', 'INVALID_STATE');
      await manager.update(User, id, { status: 'active' });
      return {};
    });
  }

  revokeSessions(id: string, ctx: RequestContext): Promise<AdminUser> {
    return this.manage(id, ctx, 'user.sessions_revoked', async (_user, _actor, manager) => {
      await this.sessions.revokeAll(id, manager);
      return {};
    });
  }

  /** Shared rules: no acting on yourself, and only super administrators act on administrators. */
  private async manage(
    id: string,
    ctx: RequestContext,
    action: string,
    work: (
      user: User,
      actor: Principal,
      manager: EntityManager,
    ) => Promise<Record<string, unknown>>,
  ): Promise<AdminUser> {
    const actor = ctx.user!;
    if (actor.id === id) throw forbidden('You cannot do this to your own account.');
    return this.db.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw notFound('User');
      if (PRIVILEGED_ROLES.includes(user.roleKey) && !can(actor, 'users.manage_privileged'))
        throw forbidden('Only a super administrator can manage this account.');
      const metadata = await work(user, actor, manager);
      await this.audit.record(ctx, { action, entityType: 'user', entityId: id, metadata }, manager);
      const updated = await manager.findOneOrFail(User, {
        where: { id },
        relations: { profile: true },
      });
      return toAdminUser(updated);
    });
  }

  /** Serialised by a lock so two super administrators cannot remove each other at once. */
  private async keepOneSuperAdmin(excludedId: string, manager: EntityManager): Promise<void> {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('paperly.super_administrators'))`);
    const [row] = (await manager.query(
      `SELECT count(*)::int AS count FROM users
       WHERE role_key = 'super_administrator' AND status = 'active' AND id <> $1`,
      [excludedId],
    )) as [{ count: number }];
    if (row.count === 0) throw conflict('Paperly needs at least one active super administrator.');
  }
}

function toAdminUser(user: User): AdminUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.profile.displayName,
    role: user.roleKey,
    status: user.status,
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
  };
}

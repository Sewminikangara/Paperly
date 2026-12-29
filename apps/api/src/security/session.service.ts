import { Inject, Injectable } from '@nestjs/common';
import type { PermissionKey, SessionInfo } from '@paperly/shared';
import { DataSource, type EntityManager, LessThan, Not } from 'typeorm';
import { randomToken, sha256 } from '../common/crypto.js';
import type { Principal, RequestContext } from '../common/request-context.js';
import { ENV, type Env } from '../config/env.js';
import { AuthToken, Session } from '../database/entities/index.js';

const DAY = 86_400_000;
const TOUCH_INTERVAL = 5 * 60_000;

@Injectable()
export class SessionService {
  constructor(
    private readonly db: DataSource,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async create(userId: string, ctx: RequestContext, manager: EntityManager = this.db.manager) {
    const token = randomToken();
    const now = Date.now();
    const expiresAt = new Date(now + this.env.SESSION_ABSOLUTE_DAYS * DAY);
    await manager.insert(Session, {
      userId,
      tokenHash: sha256(token),
      lastUsedAt: new Date(now),
      expiresAt,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });
    return { token, expiresAt };
  }

  /** Returns the user behind a token, or null if it is unknown, expired, idle or suspended. */
  async resolve(token: string): Promise<Principal | null> {
    if (token.length !== 43) return null;
    const session = await this.db.manager.findOne(Session, {
      where: { tokenHash: sha256(token) },
      relations: { user: { profile: true, role: { permissions: true } } },
    });
    if (!session) return null;
    const now = Date.now();
    const idleSince = now - session.lastUsedAt.getTime();
    if (session.expiresAt.getTime() <= now || idleSince > this.env.SESSION_IDLE_DAYS * DAY)
      return null;
    const { user } = session;
    if (user.status !== 'active' || !user.emailVerifiedAt) return null;

    if (idleSince > TOUCH_INTERVAL)
      await this.db.manager.update(Session, session.id, { lastUsedAt: new Date(now) });

    return {
      id: user.id,
      email: user.email,
      displayName: user.profile.displayName,
      role: user.roleKey,
      permissions: user.role.permissions.map((permission) => permission.key as PermissionKey),
      sessionId: session.id,
    };
  }

  async list(user: Principal): Promise<SessionInfo[]> {
    const sessions = await this.db.manager.find(Session, {
      where: { userId: user.id },
      order: { lastUsedAt: 'DESC' },
      take: 50,
    });
    const now = Date.now();
    return sessions
      .filter(
        (session) =>
          session.expiresAt.getTime() > now &&
          now - session.lastUsedAt.getTime() <= this.env.SESSION_IDLE_DAYS * DAY,
      )
      .map((session) => ({
        id: session.id,
        current: session.id === user.sessionId,
        userAgent: session.userAgent,
        ip: session.ip,
        createdAt: session.createdAt.toISOString(),
        lastUsedAt: session.lastUsedAt.toISOString(),
      }));
  }

  /** Revokes one session, but only if it belongs to the user. */
  async revoke(userId: string, sessionId: string): Promise<boolean> {
    const result = await this.db.manager.delete(Session, { id: sessionId, userId });
    return Boolean(result.affected);
  }

  async revokeAll(userId: string, manager: EntityManager = this.db.manager, exceptId?: string) {
    await manager.delete(Session, { userId, ...(exceptId && { id: Not(exceptId) }) });
  }

  /** Housekeeping: expired rows are already unusable, this only reclaims space. */
  async deleteExpired(): Promise<number> {
    const now = new Date();
    const idleLimit = new Date(now.getTime() - this.env.SESSION_IDLE_DAYS * DAY);
    const results = await Promise.all([
      this.db.manager.delete(Session, { expiresAt: LessThan(now) }),
      this.db.manager.delete(Session, { lastUsedAt: LessThan(idleLimit) }),
      this.db.manager.delete(AuthToken, { expiresAt: LessThan(now) }),
    ]);
    return results.reduce((sum, result) => sum + (result.affected ?? 0), 0);
  }
}

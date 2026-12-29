import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@paperly/shared';
import { DataSource, type EntityManager, MoreThan } from 'typeorm';
import { randomToken, sha256 } from '../../common/crypto.js';
import { AppError, invalidField, isUniqueViolation } from '../../common/errors.js';
import type { Principal, RequestContext } from '../../common/request-context.js';
import { AuthToken, type TokenPurpose, User, UserProfile } from '../../database/entities/index.js';
import { MailService } from '../../mail/mail.service.js';
import { hashPassword, verifyPassword } from '../../security/password.js';
import { SessionService } from '../../security/session.service.js';
import { AuditService } from '../audit/audit.service.js';
import { SettingsService } from '../settings/settings.service.js';

const TOKEN_TTL_MS: Record<TokenPurpose, number> = {
  verify_email: 24 * 3_600_000,
  reset_password: 3_600_000,
};
const MAX_FAILED_LOGINS = 10;
const LOCK_MINUTES = 15;

const invalidToken = () =>
  new AppError(
    HttpStatus.BAD_REQUEST,
    'INVALID_TOKEN',
    'This link has expired or was already used. Request a new one.',
  );

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DataSource,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  /** The caller always gets the same answer, whether or not the address is already registered. */
  async register(input: RegisterInput, ctx: RequestContext): Promise<void> {
    const { registrationEnabled } = await this.settings.get();
    if (!registrationEnabled)
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'REGISTRATION_DISABLED',
        'New registrations are closed at the moment.',
      );

    const passwordHash = await hashPassword(input.password);
    try {
      const token = await this.db.transaction(async (manager) => {
        const { identifiers } = await manager.insert(User, {
          email: input.email,
          passwordHash,
          roleKey: 'student',
        });
        const userId = (identifiers[0] as { id: string }).id;
        await manager.insert(UserProfile, { userId, displayName: input.displayName });
        await this.audit.record(
          ctx,
          { action: 'user.registered', entityType: 'user', entityId: userId, actorId: userId },
          manager,
        );
        return this.issueToken(userId, 'verify_email', manager);
      });
      this.mail.verification(input.email, token);
    } catch (error) {
      if (!isUniqueViolation(error, 'uq_users_email')) throw error;
      const existing = await this.db.manager.findOneByOrFail(User, { email: input.email });
      if (existing.emailVerifiedAt) this.mail.alreadyRegistered(existing.email);
      else await this.sendVerification(existing);
    }
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.db.manager.findOneBy(User, { email, status: 'active' });
    if (user && !user.emailVerifiedAt) await this.sendVerification(user);
  }

  async verifyEmail(token: string, ctx: RequestContext): Promise<void> {
    await this.db.transaction(async (manager) => {
      const userId = await this.consumeToken(token, 'verify_email', manager);
      await manager.update(User, userId, { emailVerifiedAt: new Date() });
      await this.audit.record(
        ctx,
        { action: 'user.email_verified', entityType: 'user', entityId: userId, actorId: userId },
        manager,
      );
    });
  }

  async login(input: LoginInput, ctx: RequestContext) {
    const user = await this.db.manager.findOne(User, {
      where: { email: input.email },
      select: {
        id: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        lockedUntil: true,
      },
    });
    const locked = Boolean(user?.lockedUntil && user.lockedUntil > new Date());
    const matches = await verifyPassword(user?.passwordHash, input.password);

    if (!user || !matches || locked) {
      if (user && !locked) await this.recordFailedLogin(user.id, ctx);
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'The email or password is incorrect. After several failed attempts, sign-in pauses for 15 minutes.',
      );
    }
    // Account state is only revealed to someone who knows the password.
    if (user.status !== 'active')
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_SUSPENDED',
        'This account is suspended. Contact support for help.',
      );
    if (!user.emailVerifiedAt)
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'EMAIL_NOT_VERIFIED',
        'Confirm your email address before signing in.',
      );

    return this.db.transaction(async (manager) => {
      await manager.update(User, user.id, {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      });
      await this.audit.record(
        ctx,
        { action: 'auth.signed_in', entityType: 'user', entityId: user.id, actorId: user.id },
        manager,
      );
      return this.sessions.create(user.id, ctx, manager);
    });
  }

  async logout(user: Principal | null): Promise<void> {
    if (user) await this.sessions.revoke(user.id, user.sessionId);
  }

  async forgotPassword(email: string, ctx: RequestContext): Promise<void> {
    const user = await this.db.manager.findOneBy(User, { email, status: 'active' });
    if (!user) return;
    const token = await this.issueToken(user.id, 'reset_password');
    await this.audit.record(ctx, {
      action: 'auth.password_reset_requested',
      entityType: 'user',
      entityId: user.id,
    });
    this.mail.passwordReset(user.email, token);
  }

  async resetPassword(input: ResetPasswordInput, ctx: RequestContext): Promise<void> {
    const passwordHash = await hashPassword(input.password);
    const user = await this.db.transaction(async (manager) => {
      const userId = await this.consumeToken(input.token, 'reset_password', manager);
      const found = await manager.findOneByOrFail(User, { id: userId });
      await manager.update(User, userId, {
        passwordHash,
        failedLoginCount: 0,
        lockedUntil: null,
        // Receiving the message proves control of the mailbox.
        emailVerifiedAt: found.emailVerifiedAt ?? new Date(),
      });
      await this.sessions.revokeAll(userId, manager);
      await this.audit.record(
        ctx,
        { action: 'auth.password_reset', entityType: 'user', entityId: userId, actorId: userId },
        manager,
      );
      return found;
    });
    this.mail.passwordChanged(user.email);
  }

  async changePassword(user: Principal, input: ChangePasswordInput, ctx: RequestContext) {
    const { passwordHash } = await this.db.manager.findOneOrFail(User, {
      where: { id: user.id },
      select: { id: true, passwordHash: true },
    });
    if (!(await verifyPassword(passwordHash, input.currentPassword)))
      throw invalidField('currentPassword', 'Your current password is incorrect');
    const nextHash = await hashPassword(input.newPassword);
    await this.db.transaction(async (manager) => {
      await manager.update(User, user.id, { passwordHash: nextHash });
      await this.sessions.revokeAll(user.id, manager, user.sessionId);
      await this.audit.record(
        ctx,
        { action: 'auth.password_changed', entityType: 'user', entityId: user.id },
        manager,
      );
    });
    this.mail.passwordChanged(user.email);
  }

  private async sendVerification(user: User): Promise<void> {
    this.mail.verification(user.email, await this.issueToken(user.id, 'verify_email'));
  }

  /** Issuing a token invalidates earlier ones for the same purpose. */
  private async issueToken(
    userId: string,
    purpose: TokenPurpose,
    manager: EntityManager = this.db.manager,
  ): Promise<string> {
    const token = randomToken();
    await manager.delete(AuthToken, { userId, purpose });
    await manager.insert(AuthToken, {
      userId,
      purpose,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS[purpose]),
    });
    return token;
  }

  private async consumeToken(token: string, purpose: TokenPurpose, manager: EntityManager) {
    const criteria = { tokenHash: sha256(token), purpose, expiresAt: MoreThan(new Date()) };
    const found = await manager.findOne(AuthToken, {
      where: criteria,
      lock: { mode: 'pessimistic_write' },
    });
    if (!found) throw invalidToken();
    await manager.delete(AuthToken, found.id);
    return found.userId;
  }

  /** Counts atomically in SQL so parallel guesses cannot slip past the limit. */
  private async recordFailedLogin(userId: string, ctx: RequestContext): Promise<void> {
    await this.db.manager.query(
      `UPDATE users SET
         locked_until = CASE WHEN failed_login_count + 1 >= $2
                             THEN now() + make_interval(mins => $3) ELSE locked_until END,
         failed_login_count = CASE WHEN failed_login_count + 1 >= $2 THEN 0 ELSE failed_login_count + 1 END
       WHERE id = $1`,
      [userId, MAX_FAILED_LOGINS, LOCK_MINUTES],
    );
    await this.audit.record(ctx, {
      action: 'auth.sign_in_failed',
      entityType: 'user',
      entityId: userId,
    });
  }
}

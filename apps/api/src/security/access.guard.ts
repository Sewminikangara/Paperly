import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ACCESS_KEY, type AccessRule } from '../common/endpoint.js';
import { AppError, forbidden } from '../common/errors.js';
import { can } from '../common/request-context.js';
import { ENV, type Env } from '../config/env.js';
import { sessionCookieName } from './session-cookie.js';
import { SessionService } from './session.service.js';

/** Resolves the session and enforces each route's access rule. Routes without a rule are denied. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<AccessRule | undefined>(ACCESS_KEY, context.getHandler());
    if (!rule) throw forbidden('This route has no access rule.');

    const request = context.switchToHttp().getRequest<Request>();
    const token: unknown = request.cookies?.[sessionCookieName(this.env)];
    request.principal = typeof token === 'string' ? await this.sessions.resolve(token) : null;

    if (rule === 'public') return true;
    const user = request.principal;
    if (!user)
      throw new AppError(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Sign in to continue.');
    if (rule === 'authenticated' || rule.some((permission) => can(user, permission))) return true;
    throw forbidden();
  }
}

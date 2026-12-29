import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../common/errors.js';
import { ENV, type Env } from '../config/env.js';
import { sessionCookieName } from './session-cookie.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cross-site request forgery defence, in addition to SameSite=Lax cookies. State-changing requests
 * must come from the web origin. Clients that send neither an Origin nor a session cookie (health
 * probes, scripts) carry no ambient authority and are let through to the auth guard.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;
    const origin = request.get('origin');
    const hasSession = Boolean(request.cookies?.[sessionCookieName(this.env)]);
    if (origin === this.env.WEB_ORIGIN || (!origin && !hasSession)) return true;
    throw new AppError(
      HttpStatus.FORBIDDEN,
      'CSRF_REJECTED',
      'This request came from an untrusted origin.',
    );
  }
}

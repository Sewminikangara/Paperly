import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { CurrentUser, PermissionKey } from '@paperly/shared';
import type { Request } from 'express';

export interface Principal extends CurrentUser {
  sessionId: string;
}

/** Everything a service needs to authorise and audit an action. */
export interface RequestContext {
  user: Principal | null;
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

declare module 'express-serve-static-core' {
  interface Request {
    principal?: Principal | null;
  }
}

export function contextOf(request: Request): RequestContext {
  return {
    user: request.principal ?? null,
    ip: request.ip?.slice(0, 45) ?? null,
    userAgent: request.get('user-agent')?.slice(0, 300) ?? null,
    requestId: request.id ? String(request.id).slice(0, 100) : null,
  };
}

export const Ctx = createParamDecorator((_: unknown, context: ExecutionContext) =>
  contextOf(context.switchToHttp().getRequest<Request>()),
);

/** The signed-in user. Only use on routes that are not `@Public()`. */
export const Me = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const principal = context.switchToHttp().getRequest<Request>().principal;
  if (!principal) throw new Error('@Me() used on a route without an authenticated user');
  return principal;
});

export const can = (user: CurrentUser | null, permission: PermissionKey) =>
  user?.permissions.includes(permission) ?? false;

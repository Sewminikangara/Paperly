import type { CookieOptions } from 'express';
import type { Env } from '../config/env.js';

/** The __Host- prefix makes browsers enforce Secure, Path=/ and the absence of a Domain. */
export const sessionCookieName = (env: Pick<Env, 'COOKIE_SECURE'>) =>
  env.COOKIE_SECURE ? '__Host-paperly_session' : 'paperly_session';

export const sessionCookieOptions = (env: Env): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'lax',
  path: '/',
});

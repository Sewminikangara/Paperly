import { Body, Controller, Delete, Get, Inject, Module, Param, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type EmailOnlyInput,
  emailOnlySchema,
  type LoginInput,
  loginSchema,
  messageSchema,
  type RegisterInput,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  sessionSchema,
  sessionStateSchema,
  uuidSchema,
  type VerifyEmailInput,
  verifyEmailSchema,
} from '@paperly/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { Endpoint } from '../../common/endpoint.js';
import { notFound } from '../../common/errors.js';
import { Ctx, Me, type Principal, type RequestContext } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { ENV, type Env } from '../../config/env.js';
import { AuthThrottle } from '../../security/auth-throttle.js';
import { sessionCookieName, sessionCookieOptions } from '../../security/session-cookie.js';
import { SessionService } from '../../security/session.service.js';
import { AuthService } from './auth.service.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('session')
  @Endpoint({
    summary: 'The signed-in user, or null for guests',
    access: 'public',
    response: sessionStateSchema,
  })
  session(@Ctx() ctx: RequestContext) {
    return { data: sessionStateSchema.parse({ user: ctx.user }) };
  }

  @Post('register')
  @AuthThrottle()
  @Endpoint({
    summary: 'Create a student account and send a verification email',
    access: 'public',
    body: registerSchema,
    response: messageSchema,
    status: 202,
  })
  async register(@Body(zod(registerSchema)) body: RegisterInput, @Ctx() ctx: RequestContext) {
    await this.auth.register(body, ctx);
    return { data: { message: 'Check your inbox for a link to confirm your email address.' } };
  }

  @Post('resend-verification')
  @AuthThrottle()
  @Endpoint({
    summary: 'Send a new verification email',
    access: 'public',
    body: emailOnlySchema,
    response: messageSchema,
    status: 202,
  })
  async resend(@Body(zod(emailOnlySchema)) body: EmailOnlyInput) {
    await this.auth.resendVerification(body.email);
    return { data: { message: 'If that account needs confirming, a new link is on its way.' } };
  }

  @Post('verify-email')
  @AuthThrottle()
  @Endpoint({
    summary: 'Confirm an email address with a single-use token',
    access: 'public',
    body: verifyEmailSchema,
  })
  async verify(@Body(zod(verifyEmailSchema)) body: VerifyEmailInput, @Ctx() ctx: RequestContext) {
    await this.auth.verifyEmail(body.token, ctx);
  }

  @Post('login')
  @AuthThrottle()
  @Endpoint({
    summary: 'Sign in and receive a session cookie',
    access: 'public',
    body: loginSchema,
  })
  async login(
    @Body(zod(loginSchema)) body: LoginInput,
    @Ctx() ctx: RequestContext,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, expiresAt } = await this.auth.login(body, ctx);
    await this.auth.logout(ctx.user); // Replace, never reuse, a session from before sign-in.
    response.cookie(sessionCookieName(this.env), token, {
      ...sessionCookieOptions(this.env),
      expires: expiresAt,
    });
  }

  @Post('logout')
  @Endpoint({ summary: 'End the current session', access: 'public' })
  async logout(@Ctx() ctx: RequestContext, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(ctx.user);
    response.clearCookie(sessionCookieName(this.env), sessionCookieOptions(this.env));
  }

  @Post('forgot-password')
  @AuthThrottle()
  @Endpoint({
    summary: 'Send a password reset email',
    access: 'public',
    body: emailOnlySchema,
    response: messageSchema,
    status: 202,
  })
  async forgot(@Body(zod(emailOnlySchema)) body: EmailOnlyInput, @Ctx() ctx: RequestContext) {
    await this.auth.forgotPassword(body.email, ctx);
    return { data: { message: 'If that address has an account, a reset link is on its way.' } };
  }

  @Post('reset-password')
  @AuthThrottle()
  @Endpoint({
    summary: 'Set a new password with a single-use token; signs out every device',
    access: 'public',
    body: resetPasswordSchema,
  })
  async reset(
    @Body(zod(resetPasswordSchema)) body: ResetPasswordInput,
    @Ctx() ctx: RequestContext,
  ) {
    await this.auth.resetPassword(body, ctx);
  }

  @Post('change-password')
  @AuthThrottle()
  @Endpoint({
    summary: 'Change password; signs out other devices',
    access: 'authenticated',
    body: changePasswordSchema,
  })
  async change(
    @Me() user: Principal,
    @Body(zod(changePasswordSchema)) body: ChangePasswordInput,
    @Ctx() ctx: RequestContext,
  ) {
    await this.auth.changePassword(user, body, ctx);
  }

  @Get('sessions')
  @Endpoint({
    summary: 'Active sessions of the signed-in user',
    access: 'authenticated',
    response: z.array(sessionSchema),
  })
  async list(@Me() user: Principal) {
    return { data: await this.sessions.list(user) };
  }

  @Delete('sessions/:id')
  @Endpoint({ summary: 'Revoke one of your sessions', access: 'authenticated' })
  async revoke(@Me() user: Principal, @Param('id', zod(uuidSchema)) id: string) {
    if (!(await this.sessions.revoke(user.id, id))) throw notFound('Session');
  }

  @Delete('sessions')
  @Endpoint({ summary: 'Revoke every session except this one', access: 'authenticated' })
  async revokeOthers(@Me() user: Principal) {
    await this.sessions.revokeAll(user.id, undefined, user.sessionId);
  }
}

@Module({ controllers: [AuthController], providers: [AuthService] })
export class AuthModule {}

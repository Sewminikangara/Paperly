import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { ENV, type Env } from '../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}
export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

function createMailTransport(env: Env): MailTransport {
  if (env.SMTP_URL) {
    const smtp = createTransport(env.SMTP_URL);
    return {
      send: async (message) => {
        await smtp.sendMail({ from: env.MAIL_FROM, ...message });
      },
    };
  }
  // Environment validation guarantees this branch is unreachable in production.
  const logger = new Logger('DevelopmentMail');
  return {
    send: async ({ to, subject, text }) =>
      logger.log(`\nTo: ${to}\nSubject: ${subject}\n\n${text}`),
  };
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    @Inject(ENV) private readonly env: Env,
  ) {}

  verification(to: string, token: string): void {
    this.deliver({
      to,
      subject: 'Confirm your email address for Paperly',
      text: `Confirm your email address to finish creating your Paperly account:\n\n${this.link('/verify-email', token)}\n\nThis link works once and expires in 24 hours. If you did not create an account, ignore this message.`,
    });
  }

  alreadyRegistered(to: string): void {
    this.deliver({
      to,
      subject: 'You already have a Paperly account',
      text: `Someone tried to create a Paperly account with this address, but you already have one.\n\nSign in: ${this.env.WEB_ORIGIN}/sign-in\nForgot your password? ${this.env.WEB_ORIGIN}/forgot-password\n\nIf this was not you, no action is needed.`,
    });
  }

  passwordReset(to: string, token: string): void {
    this.deliver({
      to,
      subject: 'Reset your Paperly password',
      text: `Choose a new password for your Paperly account:\n\n${this.link('/reset-password', token)}\n\nThis link works once and expires in 1 hour. If you did not ask for it, ignore this message; your password has not changed.`,
    });
  }

  passwordChanged(to: string): void {
    this.deliver({
      to,
      subject: 'Your Paperly password was changed',
      text: `The password for your Paperly account was just changed and other devices were signed out.\n\nIf this was not you, reset it now: ${this.env.WEB_ORIGIN}/forgot-password`,
    });
  }

  /** Tokens travel in the URL fragment so they never reach server logs or Referer headers. */
  private link(path: string, token: string) {
    return `${this.env.WEB_ORIGIN}${path}#token=${token}`;
  }

  /**
   * Not awaited: waiting would reveal, through response time, whether an address is registered.
   * A failed message can be requested again by the user.
   */
  private deliver(message: MailMessage): void {
    this.transport
      .send(message)
      .catch((error: unknown) =>
        this.logger.error({ err: error, subject: message.subject }, 'Email failed'),
      );
  }
}

@Global()
@Module({
  providers: [
    MailService,
    { provide: MAIL_TRANSPORT, inject: [ENV], useFactory: createMailTransport },
  ],
  exports: [MailService],
})
export class MailModule {}

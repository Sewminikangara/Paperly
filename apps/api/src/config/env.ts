import { z } from 'zod';

const flag = z.stringbool();
const blankAsUndefined = (value: unknown) => (value === '' ? undefined : value);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankAsUndefined, schema.optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().min(0).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    /** Public origin of the web application. Used for links in email, CORS and the CSRF check. */
    WEB_ORIGIN: z.url().transform((value) => new URL(value).origin),
    /**
     * How many trusted proxies append to X-Forwarded-For. The web app does not: it passes the
     * header on as it is. Counting too many lets visitors forge their address and evade rate limits.
     */
    TRUST_PROXY_HOPS: optional(z.coerce.number().int().min(0).max(10)),

    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgres:// URL'),
    DATABASE_SSL: flag.default(false),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    REDIS_URL: optional(z.string().regex(/^rediss?:\/\//, 'must be a redis:// URL')),

    COOKIE_SECURE: optional(flag),
    SESSION_IDLE_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    SESSION_ABSOLUTE_DAYS: z.coerce.number().int().min(1).max(365).default(30),

    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(600),
    RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().min(1).default(10),

    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: optional(z.string()),
    /** Signs download links issued by the local storage driver. */
    STORAGE_SIGNING_SECRET: optional(z.string().min(32)),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
    S3_BUCKET: optional(z.string()),
    S3_REGION: optional(z.string()),
    S3_ENDPOINT: optional(z.url()),
    S3_FORCE_PATH_STYLE: flag.default(false),
    S3_ACCESS_KEY_ID: optional(z.string()),
    S3_SECRET_ACCESS_KEY: optional(z.string()),
    MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(100).default(25),

    SCANNER_DRIVER: z.enum(['none', 'clamav']).default('none'),
    CLAMAV_HOST: z.string().default('127.0.0.1'),
    CLAMAV_PORT: z.coerce.number().int().default(3310),
    ALLOW_UNSCANNED_UPLOADS: flag.default(false),

    /** When unset outside production, messages are written to the log instead of being sent. */
    SMTP_URL: optional(z.string().regex(/^smtps?:\/\//, 'must be an smtp:// URL')),
    MAIL_FROM: z.string().default('Paperly <no-reply@localhost>'),

    API_DOCS_ENABLED: optional(flag),
  })
  .superRefine((env, ctx) => {
    const need = (key: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [key], message });
    if (env.STORAGE_DRIVER === 'local') {
      if (!env.STORAGE_LOCAL_DIR)
        need('STORAGE_LOCAL_DIR', 'is required for the local storage driver');
      if (!env.STORAGE_SIGNING_SECRET)
        need('STORAGE_SIGNING_SECRET', 'is required for the local storage driver (32+ characters)');
    } else {
      if (!env.S3_BUCKET) need('S3_BUCKET', 'is required for the s3 storage driver');
      if (!env.S3_REGION) need('S3_REGION', 'is required for the s3 storage driver');
      if (Boolean(env.S3_ACCESS_KEY_ID) !== Boolean(env.S3_SECRET_ACCESS_KEY))
        need('S3_ACCESS_KEY_ID', 'must be set together with S3_SECRET_ACCESS_KEY');
    }
    if (env.NODE_ENV === 'production') {
      if (!env.WEB_ORIGIN.startsWith('https://'))
        need('WEB_ORIGIN', 'must use https in production');
      if (env.COOKIE_SECURE === false) need('COOKIE_SECURE', 'cannot be disabled in production');
      if (env.TRUST_PROXY_HOPS === undefined)
        need(
          'TRUST_PROXY_HOPS',
          'must be set in production, usually to 1 for a single load balancer',
        );
      if (!env.SMTP_URL) need('SMTP_URL', 'is required in production');
      if (!env.REDIS_URL) need('REDIS_URL', 'is required in production so rate limits are shared');
      if (env.SCANNER_DRIVER === 'none' && !env.ALLOW_UNSCANNED_UPLOADS)
        need(
          'SCANNER_DRIVER',
          'configure clamav, or set ALLOW_UNSCANNED_UPLOADS=true to accept the risk',
        );
    }
  })
  .transform((env) => ({
    ...env,
    TRUST_PROXY_HOPS: env.TRUST_PROXY_HOPS ?? 0,
    COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    API_DOCS_ENABLED: env.API_DOCS_ENABLED ?? env.NODE_ENV !== 'production',
  }));

export type Env = z.output<typeof envSchema>;

/** Reports variable names and reasons only, never values. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
}

let cached: Env | undefined;
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

# Environment variables

The API checks its configuration at start-up and lists every problem by name. In development, both apps read `.env` in the repository root. In production, use your platform's secret store.

## Web app

| Variable                | Default                 | Notes                                                                                                                   |
| ----------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `API_INTERNAL_URL`      | `http://127.0.0.1:4000` | Where the web app reaches the API. **Needed at build time and at run time**, with the same value                        |
| `SUPPORT_EMAIL`         | none                    | Shown on the contact page                                                                                               |
| `STORAGE_PUBLIC_ORIGIN` | none                    | Origin of S3 links, such as `https://bucket.s3.eu-west-1.amazonaws.com`. Without it the PDF viewer cannot show S3 files |

## API

| Variable                     | Default                        | Notes                                                                                                                                                                                                                                                                                          |
| ---------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                   | `development`                  | `production` turns on the stricter rules below                                                                                                                                                                                                                                                 |
| `API_PORT`                   | `4000`                         |                                                                                                                                                                                                                                                                                                |
| `LOG_LEVEL`                  | `info`                         |                                                                                                                                                                                                                                                                                                |
| `WEB_ORIGIN`                 | required                       | Public address of the web app. Must be `https` in production                                                                                                                                                                                                                                   |
| `TRUST_PROXY_HOPS`           | `0`; must be set in production | How many trusted proxies append the visitor's address to `X-Forwarded-For`. Use `1` for one load balancer in front of the web app. Do not count the web app, which passes the header on unchanged. Too high lets visitors forge their address; too low makes all visitors share one rate limit |
| `DATABASE_URL`               | required                       |                                                                                                                                                                                                                                                                                                |
| `DATABASE_SSL`               | `false`                        | Verifies the server certificate when `true`                                                                                                                                                                                                                                                    |
| `DATABASE_POOL_MAX`          | `10`                           | Connections per API instance                                                                                                                                                                                                                                                                   |
| `REDIS_URL`                  | none                           | Required in production                                                                                                                                                                                                                                                                         |
| `COOKIE_SECURE`              | `true` in production           | Cannot be turned off there                                                                                                                                                                                                                                                                     |
| `SESSION_IDLE_DAYS`          | `7`                            |                                                                                                                                                                                                                                                                                                |
| `SESSION_ABSOLUTE_DAYS`      | `30`                           |                                                                                                                                                                                                                                                                                                |
| `RATE_LIMIT_PER_MINUTE`      | `600`                          | Per IP address. Schools often share one address                                                                                                                                                                                                                                                |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `10`                           | Per IP address, for each credential endpoint                                                                                                                                                                                                                                                   |
| `API_DOCS_ENABLED`           | `false` in production          | Serves `/api/docs`                                                                                                                                                                                                                                                                             |

### Files

| Variable                                   | Default              | Notes                                                             |
| ------------------------------------------ | -------------------- | ----------------------------------------------------------------- |
| `STORAGE_DRIVER`                           | `local`              | `local` or `s3`. Use `s3` when running more than one API instance |
| `STORAGE_LOCAL_DIR`                        | required for `local` | Relative to the working directory of the API                      |
| `STORAGE_SIGNING_SECRET`                   | required for `local` | At least 32 characters. Changing it invalidates open links        |
| `SIGNED_URL_TTL_SECONDS`                   | `300`                |                                                                   |
| `S3_BUCKET`, `S3_REGION`                   | required for `s3`    |                                                                   |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`       | none, `false`        | For S3-compatible services                                        |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | none                 | Leave empty to use the platform's own identity, which is safer    |
| `MAX_UPLOAD_MB`                            | `25`                 | Upper limit. Administrators can set a lower one                   |
| `SCANNER_DRIVER`                           | `none`               | `clamav` is required in production                                |
| `CLAMAV_HOST`, `CLAMAV_PORT`               | `127.0.0.1`, `3310`  |                                                                   |
| `ALLOW_UNSCANNED_UPLOADS`                  | `false`              | Lets production start without a scanner                           |

### Email

| Variable    | Default                        | Notes                                                      |
| ----------- | ------------------------------ | ---------------------------------------------------------- |
| `SMTP_URL`  | none                           | Required in production. Without it, messages go to the log |
| `MAIL_FROM` | `Paperly <no-reply@localhost>` |                                                            |

## Commands and tests

| Variable                                 | Used by                             |
| ---------------------------------------- | ----------------------------------- |
| `PAPERLY_ADMIN_PASSWORD`                 | `npm run admin:create`              |
| `ALLOW_DESTRUCTIVE_ROLLBACK`             | `npm run db:rollback` in production |
| `TEST_DATABASE_URL`, `TEST_REDIS_URL`    | Integration tests                   |
| `E2E_DATABASE_URL`, `PLAYWRIGHT_CHANNEL` | Browser tests                       |

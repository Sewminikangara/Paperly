# Development guide

Follow the [README](../README.md) to get running first.

## Conventions

- **Validation** belongs in `packages/shared`. Use the same schema in the form and in the API.
- **Every route** uses `@Endpoint()` with an access rule. The API refuses routes without one.
- **Errors** are thrown with the helpers in `common/errors.ts`. Write messages for the person reading them.
- **Changes** by staff are recorded with `AuditService`, inside the same transaction.
- **Paper visibility** is defined once, in `paper-visibility.ts`.
- **Colours and spacing** come from the tokens in `globals.css`, which cover both themes. Do not write raw colours in components.
- **Web data** is loaded in server components with `getData`. Client components change data with `send` and then refresh.

## Adding a feature

1. Add the schemas to `packages/shared`.
2. Add entities and a [migration](DATABASE_SCHEMA.md#changing-the-schema) if data is stored.
3. Add the service and controller in a module, and list the module in `app.module.ts`.
4. Build the page.
5. Add tests, then run `npm run openapi:export`.

A new permission goes in `packages/shared/src/access.ts` and needs a migration that grants it. A test compares the two.

## Troubleshooting

| Problem                                 | Fix                                                                                           |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| `Cannot find module '@paperly/shared'`  | Run `npm run build:shared`                                                                    |
| `Cannot find module …/dist/cli/db.js`   | Run `npm run build` once                                                                      |
| `Invalid environment configuration`     | The message names each variable. Compare with `.env.example`                                  |
| "This page did not load" on every page  | The API is not running, or `API_INTERNAL_URL` is wrong. Rebuild the web app after changing it |
| `CSRF_REJECTED`                         | Open the site at exactly `WEB_ORIGIN`. `localhost` and `127.0.0.1` are different origins      |
| Readiness reports `migrations: down`    | Run `npm run db:migrate`                                                                      |
| Port 3000 is in use                     | Set `WEB_ORIGIN=http://localhost:3200` in `.env`, then run `PORT=3200 npm run dev`            |
| Port 4000 is in use                     | Change `API_PORT` and `API_INTERNAL_URL` in `.env`                                            |
| Port 5433 or 6380 is in use             | Change the left-hand port in `docker-compose.yml` and in `.env`                               |
| No verification email                   | Look in the API log, or at http://localhost:8025 if `SMTP_URL` is set                         |
| Too many attempts while testing sign-in | Wait a minute, or raise `RATE_LIMIT_AUTH_PER_MINUTE` in your own `.env`                       |

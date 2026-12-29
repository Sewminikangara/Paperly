# Testing guide

| Suite              | Command                    | Needs                             |
| ------------------ | -------------------------- | --------------------------------- |
| Unit and component | `npm run test:unit`        | Nothing                           |
| API integration    | `npm run test:integration` | PostgreSQL; Redis for one test    |
| Browser            | `npm run test:e2e`         | PostgreSQL and Chrome or Chromium |

Run `npm run build:shared` first if you have not built the project.

## Integration tests

```sh
docker compose exec postgres createdb -U paperly paperly_test
TEST_DATABASE_URL=postgres://paperly:paperly-dev-only@127.0.0.1:5433/paperly_test \
TEST_REDIS_URL=redis://127.0.0.1:6380 npm run test:integration
```

Each test file creates its own database, runs the real migrations, starts the whole API and drops the database afterwards. The user needs permission to create databases. Without `TEST_REDIS_URL`, the shared counter test is reported as skipped.

## Browser tests

```sh
docker compose exec postgres createdb -U paperly paperly_e2e
npx playwright install chromium
E2E_DATABASE_URL=postgres://paperly:paperly-dev-only@127.0.0.1:5433/paperly_e2e npm run test:e2e
```

The run **wipes** that database, so its name must contain `e2e`. It uses ports 3100, 4100, 4125 and 4126. To use an installed Chrome, set `PLAYWRIGHT_CHANNEL=chrome` and skip the install. Set `E2E_REUSE_BUILD=1` to skip rebuilding the web app when it has not changed. The run leaves no usable production build behind, so run `npm run build` again if you need one.

The tests cover registration, sign-in, password reset, search, filters, bookmarks, downloads, the full publishing workflow and suspension. Public pages are also checked for accessibility problems in both themes, console errors and sideways scrolling on a phone.

## What to test

- Behaviour through the API or the page, not private functions.
- Who is refused, as well as who is allowed. `access.test.ts` covers new routes automatically.
- Limits enforced by the database, by trying to break them directly.

Never weaken a control to make a test pass. The browser suite raises the rate limit through configuration because its users share one address, and `rate-limit.test.ts` checks the limit itself.

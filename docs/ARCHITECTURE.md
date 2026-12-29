# Architecture

## Overview

```
Browser ──> Next.js web app ──> NestJS API ──> PostgreSQL
            (one public origin)      ├──> Redis (rate limits)
                                     ├──> File storage (local folder or S3)
                                     ├──> ClamAV
                                     └──> SMTP
```

The browser talks only to the web app. The web app forwards `/api/v1/*` to the API, so the session cookie is first-party and the API needs no public address. Pages are rendered on the server, which passes the visitor's cookie and IP address to the API.

## Repository layout

| Path                    | Contents                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `apps/web`              | Next.js app: pages in `src/app`, components in `src/components`, API access in `src/lib` |
| `apps/api`              | NestJS API                                                                               |
| `packages/shared`       | Zod schemas, types, roles and permissions used by both apps                              |
| `packages/config`       | Base TypeScript settings                                                                 |
| `infrastructure/docker` | Container images                                                                         |
| `e2e`                   | Browser tests                                                                            |
| `scripts`               | Repository checks                                                                        |

The original brief suggested separate `packages/types` and `database` folders. Types are inferred from the schemas in `packages/shared`, so a second package would only re-export them. Migrations live in `apps/api/src/database`, because they are compiled and shipped with the API.

## API modules

| Module                                 | Responsibility                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `auth`                                 | Registration, verification, sign-in, passwords, sessions                                                                         |
| `users`                                | Own profile; roles and suspension                                                                                                |
| `taxonomy`                             | Subjects, grades, boards, curriculums, examinations and years, categories                                                        |
| `papers`                               | Search and file access for readers (`papers.service`), editorial workflow (`paper-admin.service`), PDF handling (`file.service`) |
| `library`                              | Bookmarks, viewing and download history                                                                                          |
| `admin`, `audit`, `settings`, `health` | Overview figures, audit trail, settings, probes                                                                                  |

Shared infrastructure sits beside the modules: `security` (guards, sessions, rate limits), `storage`, `mail`, `database` and `common`.

## How a request is handled

1. The rate limiter counts the request by IP address.
2. The CSRF guard checks the origin of state-changing requests.
3. The access guard loads the session and applies the route's rule.
4. A Zod schema from `packages/shared` validates the input.
5. The service does the work. Changes and their audit entry share one transaction.
6. The exception filter turns any failure into the standard error body.

`@Endpoint()` declares the access rule, input, output and documentation of a route in one place.

## Paper workflow

```
draft ──submit──> pending ──approve──> approved ──publish──> published <──> archived
  ^                  └──request changes──> changes requested       │            │
  └──────────────────────────return to draft───────────────────────┴────────────┘
```

- The reviewer cannot be the uploader, unless they are a super administrator.
- Published and archived papers are read-only.
- Editing an approved draft discards the approval.
- A marking scheme stays hidden until someone releases it.

## Technology choices

| Choice                               | Reason                                                                                                                       |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Next.js with server rendering        | Papers need to be indexable by search engines and quick on slow phones                                                       |
| NestJS as one modular application    | Clear module boundaries without the cost of running several services                                                         |
| PostgreSQL full-text search          | Enough for the expected collection, and always consistent with the data. A search engine can replace `paper-search.ts` later |
| TypeORM rather than Prisma           | Migrations are plain SQL, which this schema needs for generated search vectors, partial indexes and composite keys           |
| Zod in a shared package              | One definition gives browser validation, API validation, types and OpenAPI                                                   |
| Server-side sessions rather than JWT | Suspension and sign-out take effect at once                                                                                  |
| Redis only for rate limits           | Nothing else has been shown to need it. Development works without it                                                         |
| npm workspaces                       | Ships with Node.js; two apps do not need a build orchestrator                                                                |
| TypeScript 6                         | typescript-eslint does not support version 7 yet                                                                             |

## Assumptions

- Anyone can browse published papers. Opening or downloading a file needs a verified account.
- Guests are requests without a session, not a stored role.
- Bookmarks, history and downloads belong to every signed-in user, whatever their role.
- "Paper type" in the interface is the `categories` table.

## Extending it

A new area, such as mock examinations, becomes a new API module with its own tables, schemas in `packages/shared` and pages in `apps/web`. It should read papers through `PapersService`, which owns the visibility rules. Extract a module into its own service only when it needs to scale or deploy separately.

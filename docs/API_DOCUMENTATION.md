# API

Base path: `/api/v1`. The full reference, with every request and response schema, is in [openapi.json](openapi.json). A running development API also serves it at `/api/docs`.

## Responses

```json
{ "data": { "id": "…" } }
```

Lists add paging. `page` starts at 1 and `pageSize` can be at most 50.

```json
{ "data": [], "meta": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 } }
```

Errors always look like this. `details` appears for invalid fields. Quote `requestId`, also sent as `X-Request-Id`, when reporting a problem.

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Check the highlighted fields.",
    "details": [{ "path": "email", "message": "Enter a valid email address" }],
    "requestId": "…"
  }
}
```

| Status | Meaning                                               |
| ------ | ----------------------------------------------------- |
| 400    | Unreadable request or expired link                    |
| 401    | Not signed in, or wrong credentials                   |
| 403    | Not allowed, suspended, unverified or wrong origin    |
| 404    | Missing, or hidden from you                           |
| 409    | Conflicts with the current state, such as a duplicate |
| 413    | File too large                                        |
| 422    | Invalid input                                         |
| 429    | Too many requests                                     |
| 503    | A required service is unavailable                     |

Error codes are listed in `packages/shared/src/common.ts`.

## Authentication

`POST /auth/login` sets a session cookie. Send it with later requests. State-changing requests that carry the cookie must also send an `Origin` header equal to `WEB_ORIGIN`.

## Endpoints

| Area                 | Endpoints                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session              | `GET /auth/session`, `POST /auth/login`, `POST /auth/logout`                                                                                                                                            |
| Account              | `POST /auth/register`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`                                                      |
| Devices              | `GET /auth/sessions`, `DELETE /auth/sessions`, `DELETE /auth/sessions/{id}`                                                                                                                             |
| Profile              | `GET /users/me`, `PUT /users/me`                                                                                                                                                                        |
| Catalogue            | `GET`, `POST` on `/subjects`, `/grades`, `/boards`, `/curriculums`, `/examinations`, `/categories`; `PUT`, `DELETE` on `/{id}`; `POST /examinations/{id}/years`, `DELETE /examinations/{id}/years/{id}` |
| Papers               | `GET /papers`, `GET /papers/{slug}`, `POST /papers/{id}/file-access`, `POST /papers/{id}/views`                                                                                                         |
| Library              | `GET /bookmarks`, `PUT` and `DELETE /bookmarks/{paperId}`, `GET /views`, `GET /downloads`                                                                                                               |
| Paper administration | `/admin/papers` and its `submit`, `review`, `publish`, `archive`, `return-to-draft`, `files/{kind}` and `marking-scheme` actions; `GET /admin/files`                                                    |
| Administration       | `GET /admin/overview`, `/admin/users`, `GET /admin/audit-logs`, `GET` and `PATCH /admin/settings`                                                                                                       |
| Health               | `GET /api/health/live`, `GET /api/health/ready` (outside `/v1`)                                                                                                                                         |

## Searching papers

`GET /papers?q=physics&subject=physics&year=2019&sort=year_desc`

Filters take slugs: `subject`, `grade`, `board`, `curriculum`, `examination`, `category`. `year` and `language` take values. `sort` is `relevance`, `newest`, `year_desc`, `year_asc` or `title`. Every word in `q` must match the start of a word in the paper.

## Opening a file

`POST /papers/{id}/file-access` with `{ "kind": "question_paper", "disposition": "attachment" }` returns a link that expires after five minutes. Request a new one each time. `attachment` adds an entry to the download history; `inline` is for viewing.

## Versioning

Additions stay in `v1`. A breaking change gets a new version, and the old one keeps working during the move.

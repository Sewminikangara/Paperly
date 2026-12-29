# Database schema

PostgreSQL 16. Entities are in `apps/api/src/database/entities`, migrations in `apps/api/src/database/migrations`. Primary keys are UUIDs, except for natural keys on roles, permissions and settings. All times are `timestamptz`.

## Tables

| Table                                      | Purpose                                  | Main rules                                                |
| ------------------------------------------ | ---------------------------------------- | --------------------------------------------------------- |
| `users`                                    | Sign-in identity                         | Unique lowercase email; one role; `active` or `suspended` |
| `user_profiles`                            | Name and grade                           | One per user                                              |
| `roles`, `permissions`, `role_permissions` | Access control                           | Seeded by migration                                       |
| `sessions`                                 | Signed-in devices                        | Stores a digest of the token                              |
| `auth_tokens`                              | Email verification and password reset    | Digest, single use, expiring                              |
| `subjects`, `grades`, `categories`         | Catalogue dimensions                     | Unique slug; can be hidden                                |
| `educational_boards`                       | Examination boards                       | Optional ISO country code                                 |
| `curriculums`, `examinations`              | Belong to a board                        | Unique slug                                               |
| `examination_years`                        | Year and session of an examination       | Unique per examination, year and session                  |
| `papers`                                   | Paper details and workflow state         | See below                                                 |
| `paper_files`                              | Stored PDFs                              | At most one current file per paper and kind               |
| `marking_schemes`                          | Links a paper to its marking scheme file | Hidden until `released_at` is set                         |
| `bookmarks`, `paper_views`                 | Student activity                         | One row per user and paper                                |
| `downloads`                                | Download history                         | One row per issued download link                          |
| `audit_logs`                               | Security and content events              | Append-only                                               |
| `system_settings`                          | Changed settings                         | Defaults live in code                                     |

## Relationships

```
educational_boards ─┬─< curriculums ──────────┐
                    └─< examinations ─< examination_years
                                              │
subjects, grades, categories ────────< papers >─── users (uploader, reviewer)
                                         ├─< paper_files ── marking_schemes
                                         └─< bookmarks, paper_views, downloads >─ users
```

## Rules enforced by the database

- **No duplicates.** `uq_papers_identity` allows one live paper per examination year, subject, grade, curriculum, category, language and paper code, ignoring case.
- **Consistent references.** Composite foreign keys make sure that a paper's curriculum and examination belong to its board, and that its year belongs to its examination.
- **Reviewed before published.** A check constraint refuses a published paper without an approval.
- **Safe deletion.** Catalogue entries in use cannot be deleted.

Only papers and their files use soft deletion. Download history and audit entries still need them after removal. The PDF itself is erased.

## Search

Triggers fill `papers.search_vector` from the title, paper code, related names, year and description. Renaming a subject, grade, board, curriculum, examination or category refreshes its papers. The `simple` text configuration is used because papers may be in any language, so there is no stemming; words match by prefix.

## Changing the schema

1. Edit the entities.
2. Run `npm run build:shared && npm run build -w @paperly/api`, then `npm run db -w @paperly/api -- diff` to print the SQL that is missing.
3. Add a class in `migrations/` with `up` and `down`, and list it in `migrations/index.ts`.
4. Build again, then run `npm run db:migrate` and `npm run db:check`.

CI applies, checks, rolls back and reapplies the latest migration. `synchronize` is never used. Objects that TypeORM cannot express are listed in `schema-drift.ts`.

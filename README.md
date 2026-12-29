# Paperly

Paperly is a platform where students find, read and download past and model examination papers. Staff add papers, review each other's work and publish it.

This repository holds a Next.js web app, a NestJS API and the validation rules they share. Mock examinations, performance tracking and AI features are not built; see the [roadmap](docs/PROJECT_ROADMAP.md).

## Run it locally

You need Node.js 26 (24.15 or later also works) and Docker. Without Docker, point `.env` at your own PostgreSQL 16 and Redis.

```sh
npm install
cp .env.example .env
```

Open `.env` and set `STORAGE_SIGNING_SECRET` to the output of `openssl rand -hex 32`. Then:

```sh
docker compose up -d        # PostgreSQL, Redis and a mail inbox
npm run build               # the database commands run compiled code
npm run db:migrate
PAPERLY_ADMIN_PASSWORD='choose a long passphrase' \
  npm run admin:create -- --email you@example.com --name "Your Name"
npm run dev
```

| Address                        | What it is                                              |
| ------------------------------ | ------------------------------------------------------- |
| http://localhost:3000          | Web app                                                 |
| http://localhost:4000/api/docs | API reference                                           |
| http://localhost:8025          | Mail inbox, if you set `SMTP_URL=smtp://127.0.0.1:1025` |

With `SMTP_URL` empty, emails are printed in the API log.

The database starts without papers, because the project ships no sample content. Sign in as the administrator and add, in this order: a board, curriculums and examinations with their years, subjects, grades and paper types. Then add a paper.

## Common commands

| Command                                                      | Purpose                                           |
| ------------------------------------------------------------ | ------------------------------------------------- |
| `npm run dev`                                                | Web, API and shared package, rebuilding on change |
| `npm run build`                                              | Production build of everything                    |
| `npm run lint`, `format`, `typecheck`                        | Static checks                                     |
| `npm run test:unit`                                          | Fast tests without services                       |
| `npm run test:integration`                                   | API tests against PostgreSQL                      |
| `npm run test:e2e`                                           | Browser tests                                     |
| `npm run db:migrate`, `db:rollback`, `db:status`, `db:check` | Migrations                                        |
| `npm run openapi:export`                                     | Refresh `docs/openapi.json`                       |

## Documentation

- [Development guide](docs/DEVELOPMENT_GUIDE.md), including troubleshooting
- [Architecture](docs/ARCHITECTURE.md) and [database schema](docs/DATABASE_SCHEMA.md)
- [API](docs/API_DOCUMENTATION.md)
- [Security](SECURITY.md)
- [Testing](docs/TESTING_GUIDE.md)
- [Deployment](docs/DEPLOYMENT_GUIDE.md) and [environment variables](docs/ENVIRONMENT_VARIABLES.md)
- [Roadmap](docs/PROJECT_ROADMAP.md)
- [Contributing](CONTRIBUTING.md)

# Deployment guide

No hosting platform has been chosen, and nothing deploys automatically. This page lists what any platform must provide.

## Before the first release

- [ ] A load balancer or CDN with HTTPS in front of the web app. It must append the visitor's address to `X-Forwarded-For`; set `TRUST_PROXY_HOPS` to match. Never expose the web app or the API directly, or visitors can forge their address.
- [ ] Managed PostgreSQL 16 with backups, and a tested restore.
- [ ] Redis, SMTP and ClamAV (`clamd` with a stream limit above `MAX_UPLOAD_MB`).
- [ ] A private S3 bucket with public access blocked, and `STORAGE_PUBLIC_ORIGIN` set on the web app.
- [ ] Legal review of the privacy policy and terms.
- [ ] Permission to distribute the papers you publish.
- [ ] Error and uptime monitoring.

## Images

```sh
docker build -f infrastructure/docker/api.Dockerfile -t paperly-api:$SHA .
docker build -f infrastructure/docker/web.Dockerfile \
  --build-arg API_INTERNAL_URL=http://api.internal:4000 -t paperly-web:$SHA .
```

The API address is compiled into the web image, so build one per environment.

## Release steps

1. Run the **Release check** workflow for the commit. It repeats all of CI.
2. Take a database snapshot.
3. Run migrations once: `node dist/cli/db.js up` in the API image. A lock prevents parallel runs.
4. Start the new API and wait for `GET /api/health/ready` to return 200. It checks the database, migrations and storage.
5. Start the new web version and check that `/about` and `/papers` load.
6. Send traffic to the new versions and watch the error rate.

For the first release, also create the administrator with `node dist/cli/create-admin.js`.

Invalid configuration stops the API at start-up, before it takes traffic.

## Rolling back

Redeploy the previous images. This works if migrations only add things, so split breaking changes over two releases: add the new structure first, and remove the old one once nothing uses it.

An older API reports ready against a newer schema, because it only knows its own migrations. `db down` reverts one migration and can destroy data. Production refuses it unless `ALLOW_DESTRUCTIVE_ROLLBACK=true`; restoring the snapshot is usually safer.

## Daily job

Run `node dist/cli/maintenance.js` once a day. It removes expired sessions and tokens, and retries file deletions that failed.

## Scaling

- The API keeps no state in memory, so you can add instances. Use S3 storage, and keep instances × `DATABASE_POOL_MAX` below the connection limit.
- `/_next/static/*` can be cached by a CDN for good. Pages and `/api/*` must not be cached, because they depend on the visitor.
- With S3, PDFs go straight from the bucket to the reader.

# Security

## Reporting a vulnerability

Do not open a public issue. Use GitHub's private vulnerability reporting for this repository. A monitored security address should be added here before launch.

## Controls in place

| Risk                  | Control                                                                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Broken access control | Every route declares an access rule next to its handler, and the guard denies routes without one. A test calls every documented route as every role. The web app hides what you cannot use, but the API decides.                                          |
| Privilege escalation  | Only super administrators can grant or act on administrator roles. Nobody can change their own account, and the last super administrator cannot be removed.                                                                                               |
| Password theft        | Argon2id hashing. Passwords need 12 characters or more.                                                                                                                                                                                                   |
| Password guessing     | A limit per IP address on every credential endpoint, and a 15 minute pause per account after 10 failures.                                                                                                                                                 |
| Account discovery     | Registration, reset and sign-in give the same answer whether or not an account exists.                                                                                                                                                                    |
| Session theft         | Random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie, with `Secure` and the `__Host-` prefix in production. The database stores only its digest. Sessions end after 7 idle days or 30 days in total, and on password change, reset or suspension. |
| Leaked email links    | Single use, expiring, stored as digests, and carried in the URL fragment so they stay out of logs.                                                                                                                                                        |
| Request forgery       | State-changing requests must come from `WEB_ORIGIN`. CORS allows only that origin.                                                                                                                                                                        |
| Script injection      | React escapes output. The content security policy allows only scripts with a per-request nonce.                                                                                                                                                           |
| SQL injection         | Parameterised queries. Search text is reduced to letters and digits before it reaches the query parser.                                                                                                                                                   |
| Malicious uploads     | Checks on size, extension, MIME type, signature and end marker; malware scan; random storage keys; served as `application/pdf` with `nosniff`. If the scanner fails, the upload is refused.                                                               |
| File leaks            | Storage is private. Links are signed, expire after 5 minutes and are issued only after a permission check.                                                                                                                                                |
| Lost evidence         | Security and content events go to an audit log that a database trigger makes append-only.                                                                                                                                                                 |
| Leaked secrets        | Configuration is validated at start-up without printing values. Logs contain no bodies, cookies or file links.                                                                                                                                            |

Production refuses to start without an HTTPS origin, secure cookies, a stated number of trusted proxies, SMTP, Redis and a malware scanner. You can accept the risk of unscanned files with `ALLOW_UNSCANNED_UPLOADS=true`.

## Known limits

- IP limits depend on the load balancer appending the visitor's real address and on `TRUST_PROXY_HOPS` matching it. See the deployment guide.
- There is no second factor. Add one for staff before launch.
- A signed file link works for anyone who has it until it expires.
- Someone who knows an email address can pause its sign-in by failing 10 times. The owner can reset the password to continue at once.
- If Redis is unreachable, IP limits stop applying until it returns. The per-account pause still works.
- The content security policy allows inline styles, which the dialog library needs.
- PDF checks do not look inside the document for scripts or embedded files. Browser viewers sandbox them, but a sanitising step would be safer.
- Email is sent directly from the API process. A message can be lost if the process stops at that moment; the user can request another.
- Account deletion and data export are handled by hand. Audit entries refer to users, so deletion means anonymising the account.

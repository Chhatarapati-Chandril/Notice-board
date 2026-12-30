# Notice Board backend

Node.js + Express + PostgreSQL (Neon). The frontend API contract is unchanged.

## Setup

1. Copy `.env.sample` to `.env` (never commit secrets).
2. Set `DATABASE_URL` to the PostgreSQL **pooled** connection string for the app. For Neon, use the connection URL from the console with TLS verification (`sslmode=verify-full`).
3. Set `DIRECT_DATABASE_URL` to the **direct** URL for initialization and administrative commands.
4. Run `npm ci`, then `npm run db:init` once on a new empty database. This creates the eight tables and ten notice categories. It refuses to overwrite a database with existing tables.
5. Configure the existing JWT, admin secret, CORS, Cloudinary and Brevo settings in the server's environment.
6. Use `npm start` to run the API. `GET /health` is a process-only liveness check; avoid frequent database probes so Neon can scale to zero.

To add the initial admin, supply `NOTICE_ADMIN_EMAIL` and `NOTICE_ADMIN_PASSWORD` (12+ characters) as temporary environment variables and run `npm run db:create-admin`. The email must follow the project's IIIT Sonepat validation rule. The command hashes the password, does not print it, and rejects a duplicate email. Do not add demo or known-password accounts to a public deployment.

## Notice publication and attachments

A successful admin POST returns HTTP 201 only after the notice and its
attachments commit together. Files are staged with the storage provider before
opening a PostgreSQL transaction. If an upload fails, the API returns 502
and the notice is not published. Known failed submissions clean up their
temporary files and attempt to remove **only** newly uploaded assets.
If the database connection is lost while confirming COMMIT, the outcome may
be unknown: check the board before retrying, and retain the staged assets
rather than risk deleting files referenced by a committed notice.

The integration suite submits multipart requests to the real HTTP routes
against disposable PostgreSQL. It substitutes the storage SDK for both uploads
and cleanup; no Cloudinary account is needed for tests.

## Integration tests

Use a **fresh, disposable** PostgreSQL database/Neon test branch; never run against production. Set `TEST_DATABASE_URL` and run `npm test`. The suite initializes that empty database, creates isolated synthetic fixtures, and covers SQL models and HTTP routes without sending mail or uploading files. For repeat runs use a new empty database.


### Saved notices

The browser stores bookmark IDs. Retrieve their list summaries with
`GET /api/v1/noticeboard/notices?tab=saved&ids=12,27&page=1&limit=100`.
Send at most 100 positive integer IDs per request; omit the request for an empty
bookmark list. Missing or malformed IDs in saved mode return HTTP 400.

Unlike the recent and archived views, saved mode has no default age cutoff. It
still applies the current visitor’s audience rules, excludes deleted notices,
and honors the usual search, category, date and pagination parameters. Results
are ordered by publication date descending, then ID descending; totals count
only the matching visible notices, not the number of IDs supplied.

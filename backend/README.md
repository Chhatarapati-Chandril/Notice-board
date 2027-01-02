# Notice Board backend

Node.js + Express + PostgreSQL (Neon). The frontend API contract is unchanged.

## Setup

1. Copy `.env.sample` to `.env` (never commit secrets).
2. Set `DATABASE_URL` to the PostgreSQL **pooled** connection string for the app. For Neon, use the connection URL from the console with TLS verification (`sslmode=verify-full`).
3. Set `DIRECT_DATABASE_URL` to the **direct** URL for initialization and administrative commands.
4. Run `npm ci`, then `npm run db:init` once on a new empty database. This creates the application tables, including administrator authenticator tables, and ten notice categories. It refuses to overwrite a database with existing tables.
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

## Administrator authenticator rollout

The application accepts Google Authenticator-compatible TOTP (six digits, 30-second
period) using the pinned otplib implementation. It requires no paid email/SMS
provider or external QR service. TOTP is not phishing-resistant; never share the
setup key, codes, or recovery codes with another person.

1. Rehearse the migration on a fresh disposable PostgreSQL 17 database and obtain
   an independent, verified backup of the intended deployment. For an existing
   schema, the reviewed migration is `sql/migrations/001-admin-mfa.sql`.
   Apply exactly once through the authorized database administration workflow,
   using an explicit target and transaction/error checking. Fresh initialization
   already contains the same schema; do not apply the migration a second time.
2. Deploy the MFA-aware application only after the schema is present. Keep
   `ADMIN_MFA_ENROLLMENT_ENABLED=false` and `ADMIN_MFA_REQUIRED=false` initially.
   Never expose keys in GitHub, logs, screenshots, or browser storage.
3. Configure a server-managed keyring secret `ADMIN_MFA_KEYS_JSON` (JSON object
   mapping a version ID to a separately generated 32-byte key encoded as 64
   hexadecimal characters), and set `ADMIN_MFA_CURRENT_KEY` to its version ID.
   Keep the keyring in the host's secret manager and a separately controlled,
   encrypted backup. Retain prior keys until their encrypted records have been
   migrated; losing a key can prevent authenticator verification.
4. Enable enrollment and have each authorized named publisher sign in using
   existing credentials. Open **Authenticator security** in the account menu,
   verify the current password, scan the locally generated QR (or enter the
   setup key), and confirm a current code. Save all ten one-time recovery codes
   privately. The previous sessions are revoked; sign in again with the
   authenticator, using a new code if the previous step is still current.
5. Verify every active named publisher enrolled and can access their legitimate
   workflow and recover using a saved recovery code. Only then enable
   `ADMIN_MFA_REQUIRED=true` and retire `ADMIN_LOGIN_SECRET`. Enrolled accounts
   always require their factor, regardless of the enrollment switch.
   New publisher provisioning after mandatory cutover needs an independently
   authorized bootstrap workflow; do not restore a shared secret to circumvent
   mandatory enrollment.
6. On the Authenticator security page, an enrolled publisher can replace recovery codes using the current password and a fresh authenticator code. Previous codes and any unfinished replacement tickets are invalidated atomically; save the new codes privately.
7. Recover from a lost authenticator with the account password and one unused
   recovery code. This starts a restricted five-minute replacement flow, not
   a publisher session. Confirm the replacement authenticator, save the newly
   issued codes, and sign in again. Old sessions and old recovery codes are
   invalidated. If the final response is interrupted, do not resubmit the same
   operation: first try signing in with the authenticator you just scanned. If
   it works, use the account security page to replace recovery codes with a
   fresh authenticator code. Otherwise use another unused saved recovery code;
   if none remain, contact authorized institutional support for identity-verified
   operator recovery. No email or shared-secret bypass is offered.

### Production preflight (operator checklist)

- Confirm the reviewed migration and exact app release on a disposable database.
- Verify the institution-approved independent encrypted PostgreSQL backup and a
  tested restore of the MFA-aware application. Confirm the matching keyring
  backup is separately controlled; restore a **synthetic** encrypted factor with
  the matching test key to rehearse key-restore procedures.
- Confirm every active named administrator has a working authenticator, has
  safely stored recovery codes, and has successfully verified both sign-in and
  recovery procedures. Establish a named, authorized identity-verified operator
  recovery process if all recovery codes are lost.
- Verify key IDs and retained previous keys without exposing key values. Never
  retire a key until all affected encrypted factors have been independently
  re-encrypted and verified.
- Enable mandatory MFA only after these checks, review the maintenance window,
  monitor audit events and retain a verified MFA-aware rollback release.
- Expired challenges/enrollments, old attempt windows and already-used recovery
  records are eligible for purge after one day; sanitized audit events are eligible
  after 90 days. Cleanup is scheduled daily while the service is running, with
  deduplicated catch-up on actual service startup, valid DB-backed administrator
  requests or successful ordinary bulletin reads (not health probes). If the service is asleep or unavailable, cleanup occurs after it next
  legitimately becomes available. No artificial keepalive or wake-up is scheduled. Review the institution’s retention requirements before institutional
  launch. Never log a setup key, OTP, code, password or recovery ticket.

The migration is additive except that the refresh-token column is safely widened
to text for enriched JWT claims. After any account enrolls, do not roll back to a
pre-MFA application or drop the MFA tables: that would remove enforcement.
Use a verified MFA-aware release for rollback. Disabling enrollment does not
disable enrolled-account MFA. The migration and keyring are independent of any
hosting provider and must be backed up securely before production activation.

Tests: run `npm test` for crypto and unit tests, and supply `TEST_DATABASE_URL`
for the existing disposable PostgreSQL integration suite, which now checks
enrollment, pre-auth challenges, one-use verification, recovery, session
invalidation, rate limits and existing reader/publisher functions. The frontend
`npm run test:integrated` uses the separate fresh loopback-only
`noticeboard_browser` fixture for actual browser enrollment and sign-in.
Never run synthetic fixtures against a production database.

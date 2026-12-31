# Notice Board — Vercel frontend deployment

The frontend runs on Vercel as a static Vite application. The existing Express
service and Neon PostgreSQL database remain on their current hosts. This change
does not migrate, duplicate, or expose the database. The original Render
frontend remains available for rollback continuity.

## Build

- Vercel project: `iiitsonepat-notices`
- Current public hostname: `iiitsonepat-notices.vercel.app`
- Repository root directory in Vercel: `frontend`
- Framework: Vite; install: `npm ci`; build: `npm run build`; output: `dist`
- Leave `VITE_API_URL` unset for this deployment (same-origin API requests).
  Do not set any backend database or email-provider secrets in the frontend.
- The deployment rules in `frontend/vercel.json` route `/api/*` to the existing
  Express backend before the SPA history fallback. API caching is disabled.
- Local/Render deployments may continue using their existing environment
  configuration.

### Institute header compatibility

The canonical artwork URL is `/assets/institute-header.png`. The exact legacy
`/institute-masthead-review.png` URL uses a same-origin rewrite before the SPA
fallback, preserving the image response for already-sent emails without a
duplicate source file. Vite dev and preview mirror that alias.

For the coordinated frontend/backend rollout, verify both image URLs return
the same PNG on the protected frontend preview, then promote the frontend
before any backend email starts using the canonical URL. After canonical
emails have been sent, retain a frontend release supporting both URLs for
rollback. Keep the old URL compatibility rule; it is not used for new email
or website rendering.

## Repeatable verification

Run in `frontend/`:

```sh
npm ci
npm run lint
npm test
npm run build
npm run test:e2e
```

The repository's PostgreSQL-backed integration suite remains the release gate.
The added Vercel configuration tests ensure the API route is evaluated before
the client-route fallback and cannot be accidentally cached. Build validation
does not establish that live browser cookies work through the Vercel edge.

## Release procedure

1. Review the exact Git commit and require the frontend/backend checks to pass.
2. Stage a production-target build without assigning the public alias. Keep
   Deployment Protection in place for preview access.
3. Check home, board, archive, saved, sign-in and recovery from direct links,
   reload and navigation. Verify that listing/filter requests reach the real API
   and receive fresh JSON.
4. In a legitimate authorized browser, use only a dedicated, approved test
   account to verify sign-in, session restoration after reload, sign-out and
   returning to public pages. Separately verify password-recovery email
   delivery and clean up the test account. Never use a real student's password
   or send bulk test emails.
5. Verify publishing and attachments with a dedicated test publisher in a
   disposable environment. Confirm the platform's supported upload size before
   relying on larger attachment limits.
6. Only after the checks pass, assign/promote the intended production
   hostname, then recheck it from a normal signed-out browser. Keep generated
   preview URLs protected and the existing Render site unchanged.
7. If a release check fails, do not promote; retain the prior working URL.

See [Vercel deployments](https://vercel.com/docs/deployments),
[rewrites](https://vercel.com/docs/rewrites), and
[deployment protection](https://vercel.com/docs/deployment-protection).

The `.vercel.app` hostname is the current public deployment. An
official institutional hostname and sender identity require institution
approval and control. Review hosting plan eligibility and reliability before
a campus-wide production adoption.

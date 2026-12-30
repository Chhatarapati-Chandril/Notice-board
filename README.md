# IIIT Sonepat Notice Board

A campus notice portal for the **Indian Institute of Information Technology, Sonepat**, bringing academic circulars, announcements and campus updates into one searchable place.

[![Backend CI](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/backend-ci.yml/badge.svg?branch=main)](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/backend-ci.yml)
[![Campus Bulletin UI](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/bulletin-ui.yml/badge.svg?branch=main)](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/bulletin-ui.yml)

**[Open Notice Board](https://iiitsonepat-notices.vercel.app/)** · [Maintainer handbook](docs/maintainer-guide.md) · [Contributing](CONTRIBUTING.md) · [Issues](https://github.com/Chhatarapati-Chandril/Notice-board/issues)

![Representative campus portal desktop view](docs/preview/portal-home-desktop.webp)

*Representative design snapshot. See the [current portal](https://iiitsonepat-notices.vercel.app/) for the deployed experience and the [design guide](docs/campus-bulletin.md) for desktop and mobile previews.*

## Overview

| Readers | Publishers |
| --- | --- |
| Browse current and archived public notices without signing in. | Sign in with an authorized administrator account. |
| Search by title, filter by category and date, and share stable notice URLs. | Publish a notice to the appropriate audience with attachments. |
| Save notices in the current browser and return to them later. | Edit and remove notices with confirmation. |
| Student and professor sign-in, session restoration and password recovery. | Change publisher passwords and verify publication receipts. |

Audience restrictions are enforced by the API; the browser's role-aware navigation is not the authorization boundary. The interface includes responsive layouts, keyboard navigation, accessible focus states and distinct empty/error states.

### Deployment and rollout

The public portal and existing reader/publisher workflows are deployed. Institution-controlled sender configuration, roster-based account provisioning and full-campus rollout require operational sign-off and verification.

The recovery email is connected to the live recovery service. Invitation, activation and password-change templates are prepared but not yet connected to their corresponding service workflows. Full student/staff onboarding and institutional email branding remain separate rollout tasks. See the [maintainer handbook](docs/maintainer-guide.md).

## Architecture

```mermaid
flowchart LR
    U[Reader / publisher] --> F[React + Vite on Vercel]
    F -->|REST /api| A[Express on Render]
    A --> P[(PostgreSQL on Neon)]
    A --> C[Cloudinary attachments]
    A --> B[Brevo email]
```

| Layer | Implementation |
| --- | --- |
| Interface | React, Vite, React Router, Redux Toolkit, Tailwind CSS; self-hosted Open Sans and Source Serif 4 |
| API | Node.js, Express, validation, role-aware REST routes |
| Persistence | PostgreSQL and pg connection pool |
| Infrastructure | Vercel frontend, Render API, Neon PostgreSQL, Cloudinary and Brevo |
| Quality | Node test runner, ESLint, Playwright Chromium and disposable PostgreSQL integration tests |

## Local development

**Prerequisites:** Node.js 24 (the CI version), npm and a fresh PostgreSQL database. Use separate development resources; never use production connections for local development or tests.

```sh
git clone https://github.com/Chhatarapati-Chandril/Notice-board.git
cd Notice-board
```

**Terminal 1 · Backend**

```sh
cd backend
cp .env.sample .env
npm ci
# Configure .env before proceeding.
npm run db:init  # New, empty database only
npm run dev
```

Set `PORT=8080`, `CORS_ORIGIN=http://localhost:5173`, local `DATABASE_URL` and `DIRECT_DATABASE_URL`, and development-only application/provider configuration. See [backend setup](backend/README.md) for environment requirements, database initialization and authorized publisher provisioning. Never commit credentials.

**Terminal 2 · Frontend** (from the repository root)

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the local backend on port 8080 by default. See [frontend setup](frontend/README.md).

## Quality gates

| Check | Command (in relevant directory) |
| --- | --- |
| Backend unit and database integration | `npm test` in `backend/` |
| Frontend lint, unit tests and production build | `npm run lint && npm test && npm run build` in `frontend/` |
| Chromium UI tests with synthetic fixtures | `npx playwright install chromium`, then `npm run test:e2e` in `frontend/` |
| Browser → Express → PostgreSQL integration | `npm run test:integrated` in `frontend/` |

Set `TEST_DATABASE_URL` specifically for the database-backed suites. The integrated browser suite requires a new, empty PostgreSQL 17 database on localhost and installed backend dependencies. Never run integration suites against production. Tests use synthetic fixtures and do not send real mail or upload live files. See [test setup](frontend/README.md#quality-checks) and [Actions runs](https://github.com/Chhatarapati-Chandril/Notice-board/actions).

## Repository map

```text
backend/                 API, SQL schema/seed, mail templates, tests
frontend/                React application, shared styles, browser tests
.github/workflows/       Backend CI and Campus Bulletin UI checks
docs/                    Design, publishing, deployment and maintenance guides
```

- [Campus bulletin design, routes and accessibility](docs/campus-bulletin.md)
- [Publisher and account workflows](docs/publisher-workflows.md)
- [Vercel deployment and release procedure](docs/vercel-deployment.md)
- [Maintainer handbook and launch gates](docs/maintainer-guide.md)

## Contributing

Create a focused branch, define the intended behavior, and open a pull request with test evidence. Require both Actions workflows to pass before merging. See [CONTRIBUTING.md](CONTRIBUTING.md), and use [SECURITY.md](SECURITY.md) for private reporting of security or sensitive-data concerns.

Use institutional branding, personal data and external service accounts only with the institute's authorization.

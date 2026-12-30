# Campus Bulletin frontend

React and Vite client for the IIIT Sonepat Notice Board. React Router owns the page URLs; Redux Toolkit stores the current frontend account; the Express/PostgreSQL API enforces reader and publisher permissions. The campus portal at `/` links to available services and adapts to the account role. The public notice board at `/noticeboard` works without an account, and the database remains the source of truth.

## Local development

From this directory with Node 24:

```sh
npm ci
npm run dev
```

Vite proxies `/api` to `http://localhost:8080` by default. Set `VITE_API_URL` to your backend origin (without `/api/v1`) only when intentionally using a separate API origin. Follow the [backend guide](../backend/README.md) to initialize a local database and backend configuration. Do not point browser tests at production. Production static hosting must rewrite unknown client routes to `index.html`.

## Route contract

See the [campus bulletin guide](../docs/campus-bulletin.md#stable-routes) for canonical portal, reader, detail, publisher and account routes, old-link compatibility, appearance tokens and accessibility behavior. `src/bulletin/routes.js` builds route targets and validates sign-in return destinations. Authorization of notices and publishing is enforced on the API, not on the route guard alone.

## Quality checks

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`test:e2e` runs the real optimized client in Chromium with synthetic API fixtures. It covers portal destinations and roles, navigation, filtering, unavailable states, accessibility, local font rendering, viewport widths and account/publisher interactions. Unexpected test skips fail the run.

The integrated browser suite requires a **new, empty disposable PostgreSQL 17 database on localhost** named `noticeboard_browser` and dependencies installed in `../backend`. It refuses a remote or initialized database. Set `TEST_DATABASE_URL` to that disposable database's URL, then run:

```sh
npm run test:integrated
```

This suite starts real Express and Vite servers, seeds synthetic guest/student/professor/publisher records, and checks browser journeys through the API, including sharing direct notice URLs, permissions, archive/saved, publisher sign-in and publishing lifecycle. It does not send real emails or upload to external storage. Both browser suites and backend integration run in GitHub Actions on pull requests and designated branches.

# Campus Bulletin

The bulletin is a reading surface first. Open `/noticeboard` (or `/`) without logging in. The server decides which notices the reader may see. Campus sign-in unlocks the student's, professor's or publisher's own view. Existing home and login URLs remain valid; there is no portal of unavailable applications between a reader and a notice.

## An institutional register, not a marketing homepage

| Reference | Principle adapted |
|---|---|
| [MIT Registrar: Academic Calendar](https://registrar.mit.edu/calendar) | Group the information that helps a reader decide: date, category and a plain-language headline. Give filters a predictable position. |
| [Cambridge University Reporter](https://www.reporter.admin.cam.ac.uk/) | Treat the current issue and the archive as two reading tasks, not two different applications. |
| [ETH Zürich: Student Portal News](https://ethz.ch/students/en/news.html) | Make category and publication date quiet metadata; let the headline lead. |
| [Oxford Student News archive](https://www.ox.ac.uk/students/student-news/archive-of-oxford-student-news) | State the intended audience clearly where it changes what a reader can access. |

The existing institute mark is retained. The drawing is an original architectural study, not a representation of a particular campus building. No notice is pinned, labelled urgent, given a deadline, or described as official based on its category. No sample notices appear in the real board unless explicitly published by the operator.

## Reading and publishing

- **Current** means published in the last 30 days; **Archive** means older. Picking an explicit publication date searches that calendar day (India Standard Time), irrespective of age. The selected tab, search, category, date and page are encoded in the URL; refresh and browser history retain them.
- **Saved** stores notice IDs locally, scoped to the account or public visitor. It can find an older saved notice without first downloading the entire board. The API rechecks the audience and excludes removed notices on every request. No title, notice body or attachment is saved by the bookmark feature.
- Notices open in a native modal dialog. Keyboard users can open a headline, navigate the attachments, press Escape and return to the headline. Attachment links name the file and disclose opening a new tab.
- Search failure is not the same as no results. Network failures retain the query and offer a retry. Filtered zero results can be cleared; unfiltered empty current/archived/saved collections have their own guidance.
- On narrow displays, collections remain named; secondary filters expand behind a single control. No horizontal table or hidden icon-only category list. Campus credentials and the publisher secret are requested only on their corresponding sign-in screens.

Publisher workflows have a [separate guide](publisher-workflows.md) covering creating, editing, attachments and recovery.

## Design and code

`frontend/src/bulletin/styles/foundation.css` defines the shared paper, ink, rules, accent and focus tokens. `CampusShell` owns the header and footer, and the bulletin's shared tokens also style campus sign-in and the notice reading dialog. The visual hierarchy uses the local system sans, a newspaper-style serif headline and monospaced dates; no external font service is required.

`model.js` normalizes the filter URL, calendar-day query and saved-ID results; `useResource.js` owns cancellable request lifecycles so a slow old response cannot overwrite a newer query. Rendering is separated into filters, list, detail and account access. The appearance changes do not require a migration, new production secrets or storage service.

## Verification

From the repository root, install the locked dependencies in `frontend` and `backend`.

```sh
cd frontend
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` covers interactions, touch-sized layouts, filtering/pagination, empty/error handling, sign-in and automated accessibility in real Chromium with deterministic synthetic API fixtures. The browser suite fails on an unexpected skip; accessibility scans complement, not replace, keyboard and responsive checks.

For the end-to-end service check, use **a new, empty local PostgreSQL 17 database named `noticeboard_browser`**, install the backend packages, export its `TEST_DATABASE_URL`, then run `npm run test:integrated` from `frontend`. The harness rejects other database names, non-loopback hosts and initialized schemas. It starts the real Express service and Chromium and runs against disposable notices, without Neon, real accounts, uploads or mail. The separate backend workflow still covers HTTP/model integration on PostgreSQL 17. Test outputs are not a claim that the changes have been deployed.

## Matched previews

These are browser captures of the same synthetic fixture on the baseline and candidate (not production notices). The 390px design displays live category/date controls on demand; the 320px regression includes the detail dialog.

| Desktop | Phone |
|---|---|
| [Before](preview/bulletin-before-desktop.webp) · [After](preview/bulletin-desktop.webp) | [Before](preview/bulletin-before-mobile.webp) · [After](preview/bulletin-mobile.webp) |

[Notice detail](preview/bulletin-detail.webp) · [Campus sign-in](preview/bulletin-signin.webp) · [Publisher desk](preview/publisher-desktop.webp) · [Mobile account recovery](preview/recovery-mobile.webp)

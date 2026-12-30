# Campus portal and notice board

The campus portal is the home directory of working services. Notice board, archive, saved notices and the applicable account or publishing services have clear destinations. Guests can browse public notices without signing in; campus accounts see the notices the API allows for their role. Unimplemented service placeholders are not offered. This is a student-built campus project, not an official endorsement by any university referenced below.

## Design rationale

The interface follows a restrained institutional reading hierarchy: white paper, regular serif headings, highly readable sans-serif text, thin functional rules, conventional underlined links, and one navy navigation/primary-action color. Decorative eyebrow bars, heavy display weights, redundant labels, and colored cards are removed. The notice list stays a dated register rather than a gallery of cards.

The [Cambridge University Reporter homepage](https://www.reporter.admin.cam.ac.uk/) was inspected in Chromium at desktop and phone widths. Its computed desktop typography used Feijoa 44px/59.4px for H1 and 28px/39.2px for H2 at weight 400; its body used Open Sans 16px/24px at weight 400, and active navigation used weight 550. We adapt the hierarchy with locally bundled, openly licensed Source Serif 4 and Open Sans, not the proprietary Cambridge typeface, layout assets or institutional identity.

| Reference | Principle adapted |
|---|---|
| [IIT Bombay Academic Office: circulars](https://acad.iitb.ac.in/circulars) | Direct, readable notice titles and clear academic context. |
| [IIT Delhi Academic Circulars](https://academics.iitd.ac.in/circulars/) | Searchable, dated register with distinct item actions; no distracting photo banner. |
| [IIT Madras: Students](https://www.iitm.ac.in/students) | Public resources and campus-only account routes are distinguishable. |
| [IIT Kanpur: internal circulars](https://iitk.ac.in/doaa/internal-circulars) and [IIT Kharagpur: archive](https://hmc.iitkgp.ac.in/web/archived-notices/) | Dates and descriptive notice subjects support efficient retrieval of past notices. |
| [Cambridge Reporter archive](https://www.reporter.admin.cam.ac.uk/online-reporter-archive) and [Department of Engineering](https://www.eng.cam.ac.uk/) | Stable archive location, explicit navigation and a distinct institutional content hierarchy. |
| [MIT Registrar calendar](https://registrar.mit.edu/calendar/current) | Clear date column, horizontal rules and a logically positioned filtering toolbar. |
| [ETH Zürich student notices](https://ethz.ch/students/en/news/student-news.html) | Readable sans-serif titles, understated dates and source/category metadata. |
| [Stanford Student Services: academic dates](https://studentservices.stanford.edu/events/academic-dates) | Dates and category establish context; the linked title leads. |
| [Imperial Student Hub](https://www.imperial.ac.uk/student-hub/) | Crisp institutional hierarchy and purposeful navigation, without adopting promotional imagery. |

These references were examined as public pages; no notice text, visual assets, branding, credentials or university-specific data were copied. Typography is supplied by the version-locked [Fontsource Open Sans](https://fontsource.org/fonts/open-sans) and [Source Serif 4](https://fontsource.org/fonts/source-serif-4) packages (SIL Open Font License 1.1) and bundled by Vite. It works without an external font CDN; the browser loads the needed Unicode subsets.

## Stable routes

| Route | Purpose |
|---|---|
| `/` | Campus portal; `/home` redirects here. Public, member and publisher directories list actual available services. |
| `/noticeboard` | Current notices. The former `/home/noticeboard` and home URLs with legacy notice filters remain compatible. |
| `/noticeboard/archive` | Older notices. Legacy `?tab=old` links redirect here, preserving search/category/date/page. |
| `/noticeboard/saved` | This browser's saved notices, scoped to the public visitor or authenticated account. Legacy `?tab=saved` remains supported. |
| `/noticeboard/notices/:id` | A linkable notice detail. Reload and new-tab opening work. The reader collection and filters remain in the URL. Back/forward and Escape/close preserve the originating list and keyboard focus; direct entry has a safe return to the board. |
| `/login` | Student or professor access. Default sign-in returns to the portal. A local, allowlisted `returnTo` preserves an explicitly requested reader route. |
| `/admin/login` | Publisher access. Default sign-in returns to the role-aware portal. Admin-only routes are guarded; the actual API rechecks all permissions. |
| `/noticeboard/publish` | Publisher form; old `/post-notice` remains a redirect. |
| `/noticeboard/notices/:id/edit` | Publisher edit; old `/noticeboard/edit/:id` remains a redirect. |
| `/admin/change-password` | Publisher password change. |
| `/forgot-password` | Student/professor account recovery; preserves an intended reader destination. |
| `/unauthorized` | Explicit permission feedback; visitors can sign in as a publisher or return to public notices. |
| Other paths | Explicit not-found page with safe navigation. Malformed notice IDs are not sent to the database. |

The frontend is a single-page app: direct URLs require a hosting rewrite to `index.html`. Render's existing public frontend returned the HTML application shell on collection, detail, login and unknown paths; the client presents its own not-found state, not a server-generated HTTP 404. No hosting or database settings need changing for this release. A server response of 403 or 404 for a notice uses the same unavailable message, without revealing whether another role can read it. Transient failures are distinct and retryable. Successful reauthentication after a failed protected request restores the allowlisted destination; refresh-token architecture is otherwise unchanged.

## Reading and publishing

- Current, archive and saved remain real collections. The active path, title search, category, date and page are predictable, refreshable and history-aware. Browser date input is converted to the campus calendar day in Asia/Kolkata; impossible dates and out-of-range IDs are rejected before requests.
- Saved collection stores IDs locally by account and loads only exact IDs in bounded batches, including older notices. API listing and detail queries recheck audiences and omit deleted records. Direct file hosting/access remains unchanged.
- Notice titles are links, not one-off buttons: a reader can open in a separate tab or share the URL. Attachments keep descriptive filenames and disclose opening in a new tab. The modal handles keyboard focus and direct entry.
- Search failure, no matching filters, no current notices, no archived notices, and no local saves are different states. Readers can recover without losing filters.
- Mobile keeps the collections named and presents a progressive filter disclosure. Native controls, local font rendering, readable contrast and touch-target geometry are tested at narrow sizes. Editable fields use a single muted, high-contrast 2px focus boundary inside the existing border on both mouse and keyboard focus. The composite search field uses the same boundary on its wrapper; other keyboard controls retain a separate focus indicator, and forced-colors mode uses the system Highlight color. Normal typing and text selection stay available.
- [Publisher workflows](publisher-workflows.md) cover creation, editing, files, recovery and role changes. A submission with attachments becomes visible only after uploads and database writes succeed.

## Developer entry points and verification

`frontend/src/bulletin/styles/foundation.css` owns color, typography, borders, focus and spacing tokens. `home.css`, `board.css`, `record.css`, `access.css`, `responsive.css` and `editorial/editorial.css` reuse those tokens. `bulletin/routes.js` centralizes canonical paths, legacy aliases, valid notice IDs and allowlisted return destinations. `bulletin/model.js` owns the filters and saved-id query; `useResource.js` owns cancellable requests. `CampusHome`, `CampusShell`, `NoticeBoard`, the list, record, filters, login and publisher components retain their respective responsibilities.

Use the [frontend developer guide](../frontend/README.md) for local setup and quality checks. CI covers real browser navigation (direct link, reload, history, focus, missing and guarded routes), responsive layouts, actual local typeface use, WCAG A/AA automated scans, forms and PostgreSQL 17 API/browser integration. Tests use synthetic fixtures or a disposable loopback database, not Neon or production accounts. A green candidate does not establish production deployment verification.

**Regression evidence:** on the prior review tree, Chromium opening `/noticeboard/notices/21` or `/not-a-real-page` landed silently on `/noticeboard` (no detail dialog and no not-found heading). The revised route tests prove direct notice access, reload, new-tab navigation, browser Back/Forward, keyboard focus recovery, unknown/invalid record states and approved role-specific destinations. The real browser/Express/PostgreSQL suite verifies that a guest and professor cannot read a student-only notice, that student login returns to the original record, and that an expired publisher session can sign in again without creating an unauthorized notice. The existing suites still verify bookmark scoping, publisher CRUD, attachment failures and rollback, and account forms. The restored portal is tested through all six real public destinations, reload and Back/Forward, role-specific links, narrow layouts and link dimensions, the `/home` alias, and sign-in return to the board. The real PostgreSQL browser journeys enter through the portal and confirm actual student/professor/publisher logins and their role-specific directory entries.

## Matched previews

All previews are actual Chromium captures of synthetic fixtures, not institutional announcements or real accounts. The immediate previous review used a larger navy mast and sans-serif headings. The current revision introduces a separate functional portal and the quieter Cambridge-inspired regular typography while retaining the stable reader and publisher links.

| Desktop | Phone |
|---|---|
| [Prior navy board](preview/bulletin-v2-desktop.webp) · [Revised board](preview/bulletin-desktop.webp) | [Prior navy board](preview/bulletin-v2-mobile.webp) · [Revised board](preview/bulletin-mobile.webp) |
| [Campus portal](preview/portal-home-desktop.webp) · [Publisher portal](preview/portal-publisher-desktop.webp) | [Campus portal](preview/portal-home-mobile.webp) |

[Notice detail](preview/bulletin-detail.webp) · [Mobile detail](preview/bulletin-detail-mobile.webp) · [Archive](preview/bulletin-archive.webp) · [Saved](preview/bulletin-saved.webp) · [Campus sign-in](preview/bulletin-signin.webp) · [Publisher desk](preview/publisher-desktop.webp) · [Mobile publisher](preview/publisher-mobile.webp) · [Unknown route](preview/bulletin-not-found.webp) · [Mobile recovery](preview/recovery-mobile.webp) · [Publisher sign-in](preview/publisher-signin-mobile.webp).

Earlier design history: [cream editorial desktop](preview/bulletin-prior-desktop.webp) and [phone](preview/bulletin-prior-mobile.webp), plus the [original desktop](preview/bulletin-before-desktop.webp) and [phone](preview/bulletin-before-mobile.webp) captures.

# Notice Board maintainer handbook

[Repository overview](../README.md) · [Backend setup](../backend/README.md) · [Frontend setup](../frontend/README.md)

This handbook distinguishes the deployed portal from the remaining operational work required for institute-wide rollout. It is a release checklist, not a guarantee of production capacity.

## Environments and ownership

| Environment | Purpose | Data policy |
| --- | --- | --- |
| Local development | Frontend/API development and reproducible checks | Fresh development database; synthetic data only |
| CI | Syntax/lint, unit, browser and PostgreSQL integration | Disposable PostgreSQL 17 services; no production provider secrets |
| Protected preview | Frontend review before public promotion | Dedicated, approved test identities where required |
| Public portal | [Notice Board](https://iiitsonepat-notices.vercel.app/) | Reviewed releases against existing managed API/database |
| Institutional rollout | Campus adoption after operational sign-off | Institution-authorized identity, roster and service ownership |

Vercel builds and serves `frontend/`. The API runs on Render and PostgreSQL on Neon. The frontend rewrites `/api/*` to the API before the SPA fallback. API responses must not be cached. See [deployment procedure](vercel-deployment.md).

Keep server secrets in backend configuration. Do not place connection strings, credentials, access or recovery tokens, provider keys or account records in frontend configuration, documentation, screenshots, commits or issues.

## Release checklist

- [ ] Confirm the exact commit, intended scope and changed files.
- [ ] Both [Backend CI](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/backend-ci.yml) and [Campus Bulletin UI](https://github.com/Chhatarapati-Chandril/Notice-board/actions/workflows/bulletin-ui.yml) pass on the candidate; investigate failures or unexpected skips.
- [ ] Verify exact main-branch checks and deployed commit. Vercel promotion and Render deployment are independent. Keep preview URLs protected and the previous working deployment available.
- [ ] Check the process health and public category/list/detail behavior, including direct routes, reload and navigation. Confirm API responses remain uncached.
- [ ] Verify affected authenticated journeys with dedicated approved test identities; remove temporary test records after the check. Do not reuse real account passwords or send bulk test email.
- [ ] Verify publication, attachments and account recovery with controlled fixtures. A green build alone does not prove delivery or real production behavior.
- [ ] Record links to CI and the deployed revision in the PR or release notes.

See the [route contract](campus-bulletin.md#stable-routes) and [publisher workflows](publisher-workflows.md).

## Institutional correspondence

The shared layout produces HTML and plain text. Recovery is connected to the existing service; other event templates do not create accounts, issue invitations or send notifications. Connect those workflows in independently reviewed changes.

Institutional branding is explicit and must remain disabled until the institute authorizes the identity, sender and artwork.

| Configuration field | Purpose |
| --- | --- |
| `NOTICE_BOARD_BRANDING` | Explicit institutional presentation mode |
| `EMAIL_FROM`, `NOTICE_BOARD_APPROVED_SENDER` | Verified transactional sender and matching approved identity |
| `NOTICE_BOARD_LETTERHEAD_URL` | Public HTTPS URL of approved artwork |
| `NOTICE_BOARD_PUBLIC_URL` | Approved HTTPS portal origin used to construct fixed navigation links |
| `BREVO_API_KEY` | Server-only provider credential; keep in hosting environment |

Use the institute's authorized sender and domain-authentication process. Configuration checks do not replace provider/domain approval. Preview all email types with synthetic data, then verify one consented delivery to a dedicated test recipient before broader communication. Confirm provider quotas and reliability before activating accounts in batches.

## Account rollout gates

- Institute-authorized data handling, account ownership, student and staff roster policy.
- Reviewed and validated roster import and secure account activation; no default/shared passwords or unsolicited invitation batches.
- Authorized sender and letterhead; verified delivery for each enabled email workflow.
- Controlled staging performance tests and an institute-approved hosting plan for expected traffic.
- Owned support, publishing, recovery, incident triage and data-retention processes.

## Reliability and recovery

- Monitor provider dashboards for availability, quotas, cold starts, delivery, storage and data transfer. Check current official [Render](https://render.com/docs/free), [Neon](https://neon.com/docs/introduction/plans), [Vercel](https://vercel.com/docs/plans/hobby) and [Brevo](https://www.brevo.com/pricing/) limits before adoption.
- Benchmark isolated fixtures, not the public portal. Record workload, resource limits, latency percentiles, success and realistic limitations; local results do not guarantee hosted throughput.
- Maintain backups and a tested restore process under the responsible operator's control. Initialize only fresh empty databases; never reinitialize a live service.
- For a failed release, preserve the last working deployment, review sanitized logs and roll back or redeploy a known-good commit using provider controls.
- If publication fails ambiguously, check whether the notice already exists before retrying. See [publisher workflows](publisher-workflows.md).
- Report security and sensitive-data concerns privately according to [SECURITY.md](../SECURITY.md).

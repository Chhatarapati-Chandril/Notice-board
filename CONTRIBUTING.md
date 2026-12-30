# Contributing to the Notice Board

## Workflow

1. Start from current `main` and create a focused branch (`feat/`, `fix/` or `docs/`).
2. Explain the problem and expected behavior in an issue or pull request. For an ordinary bug, note the affected route, device/browser, expected and actual behavior, and non-sensitive evidence. For a security concern, follow [SECURITY.md](SECURITY.md) instead.
3. Reproduce the relevant behavior in a local or protected test environment. Keep changes small, reusable and aligned with existing components, route contracts and services.
4. Include focused tests. Use synthetic fixtures and disposable databases; never use production accounts, credentials or personal records in a regression test.
5. Open a pull request, identify which checks were run and any remaining verification. Require both CI workflows to pass before merging.
6. Verify an affected deployed workflow before declaring a defect resolved. Record the verified commit and release result.

## Development standards

- Install dependencies via `npm ci` and use Node.js 24, matching CI.
- Preserve API contracts and accessible interaction patterns. Use shared design tokens and components rather than duplicate styling or magic constants.
- Keep provider and database settings in the appropriate environment; use the example configuration for names only.
- Do not include screenshots containing recovery codes, credentials, student information or private data.
- Keep documentation and tests in sync with behavior. Do not claim a feature is operational or an incident resolved without verification.

See the [README](README.md), [backend setup](backend/README.md) and [frontend setup](frontend/README.md) for commands and the developer workflow.

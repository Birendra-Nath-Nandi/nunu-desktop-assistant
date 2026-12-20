# Contributing to Nunu

Thanks for helping with Nunu. This guide keeps changes small, safe, and easy to review.

## Requirements

- Windows 10/11
- Node 26+
- npm 12+

## Setup

```powershell
npm install
npm run dev
```

## Checks before a pull request

Run the full check suite:

```powershell
npm run verify
```

It runs guard, typecheck, lint, tests, and build. All steps must pass. For UI changes, also run the manual checks in [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md).

## Code rules

The contracts are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/SECURITY.md`](docs/SECURITY.md), and [`docs/STACK.md`](docs/STACK.md).

- Use TypeScript strict mode. Do not use `any` or raw HTML.
- Keep the pinned dependencies. Do not add packages without prior discussion.
- Keep plain CSS with tokens. Do not add a UI or CSS framework.
- Keep the renderer free of `electron` and `@main/*` imports. All OS access goes through `window.nunu`.
- Keep security rules intact: CSP, Electron flags, Zod validation, allowlists, and confirmation requirements.
- Add or update tests for changed logic. Do not weaken or delete tests to make them pass.
- Do not add secrets, API keys, or personal data to files.

## Pull requests

1. Fork the repository and work on a branch.
2. Keep each pull request focused on one change.
3. Describe what changed and why. List the checks you ran.
4. Link the related issue when one exists.

Small, clear changes are easier to review and merge.

## Reporting issues

Use the GitHub issue templates for bugs and feature requests. For security problems, follow [`docs/SECURITY.md`](docs/SECURITY.md) and avoid posting details in a public issue.

## Code of conduct

By taking part, you agree to follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

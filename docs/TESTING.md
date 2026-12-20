# Nunu — Testing & Verification

## Verification

Run before a release or after a change:

```powershell
npm run verify
```

It runs guard → typecheck → lint → tests → build. It must print `GUARD OK` and finish with no errors. If it fails, fix the cause; do not weaken the check.

For UI changes, also run the relevant manual checks in `docs/QA_CHECKLIST.md`. Manual UI checks are part of acceptance, not optional.

## Test layout and style

- Location: `tests/*.test.ts` (Vitest, node environment). No jsdom, no browser tests.
- Pure functions: table-driven tests for happy path, boundary, invalid input.
- Repos: use `openDatabase(':memory:')` or a temp file; never touch `%APPDATA%`.
- Services: inject `now`, timers, `fetch`, `spawn`, crypto, and event callbacks. No real network, no real OS launch, no real `setTimeout` longer than 1s.
- Renderer stores/hooks: test only pure helpers and pure Zustand reducers that do not touch `window`; use `vi.stubGlobal` only when needed. UI components are verified by typecheck + lint + build + manual checklist.
- Fake IDs must be deterministic (e.g. `idFn` returning `id-1`), not random.
- Fake API keys must be `"test-key"`, never `sk-...`-shaped.
- Assert on stable substrings unless exact copy is part of the contract.
- Clean up temp dirs in `afterEach`; close databases; restore mocks (`restoreMocks` is on).

## Checks by change type

| Change type | Automated | Manual |
| --- | --- | --- |
| Pure util/parser | unit tests for valid/invalid/boundary | none |
| Repo/DB | in-memory CRUD + prefix/ordering tests | none |
| Main service | injected fakes; error paths | none |
| IPC/preload wiring | typecheck/lint/build/guard | app launches, method works |
| Renderer component | typecheck/lint/build/guard | visual check at 1240×800 and 1024×680 |
| Renderer flow | typecheck/lint/build | manual click-path checklist |
| Packaging | `npm run package:win` exit 0; exe exists | installer launches |

## Manual visual checks

Start `npm run dev`; confirm the window opens without a blank screen and DevTools console has no errors. Follow the relevant items in `docs/QA_CHECKLIST.md` and note the result in the change description, e.g. `Manual: opened palette with Ctrl+K, filtered /note, Enter prefilled composer.`

## Smoke test

`npm run smoke` launches the built app with `playwright-core`'s `_electron.launch({ args: ['out/main/index.js'] })`, waits for the NUNU window title, asserts the HUD root is visible, checks no page errors, and closes the app. It does not require a packaged installer.

## Regression rules

- Never delete or skip a failing test. Fix the code or report the failure.
- Do not change a shared contract to fit a local implementation unless the contract changes; update all call sites and tests together.
- Do not fix unrelated files in the same change.
- If a fix fails after two attempts, stop and report the exact error and what you tried.

## Data safety

- Tests use temp dirs under the OS temp folder, never `%APPDATA%\Nunu`.
- No test may send network requests. Fake `fetch` at the boundary.
- No test may launch real Notepad/Paint/browser. Inject a fake spawn/openExternal.
- No test may call real PowerShell/TTS. Test script/args only; runtime TTS is manual.

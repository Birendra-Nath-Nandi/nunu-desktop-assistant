# Nunu — Security & Privacy Contract

Nunu is a single-user local app, but it talks to a user-supplied AI provider and can launch apps, open URLs, and write data. Security is enforced by architecture, not model obedience.

## 1. Non-negotiable rules

1. The renderer has **no Node.js access**. `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webSecurity: true`.
2. The LLM never receives raw shell, PowerShell, filesystem, or arbitrary IPC access. It can only propose the nine tools in `PRODUCT.md` §4.3, with Zod-validated arguments.
3. Every tool except `get_system_status` requires explicit user confirmation. There is no "always allow" in v1.
4. Dependencies stay as pinned in `package.json`. No secrets or personal data are committed. Repository automation is limited to CI verification and issue/PR templates under `.github/`.
5. No telemetry, analytics, crash reporting, remote logging, accounts, or cloud sync. The only network calls are:
   - user-configured Chat Completions endpoint (`{provider.baseUrl}/chat/completions`);
   - optional user-configured transcription endpoint (`.../audio/transcriptions`);
   - `shell.openExternal` to a user-confirmed `http(s)` URL or a DuckDuckGo search.
6. Never log or persist message content, API keys, clipboard contents, memory facts, or tool argument bodies beyond the local SQLite/audit rules. Audit log stores a truncated summary (≤500 chars) and outcome.
7. API keys are stored only via Electron `safeStorage`. If encryption is unavailable, keep the key in memory for the session and tell the user it was not saved. Never write plaintext.
8. User data lives only in `%APPDATA%\Nunu`: `nunu.db`, `settings.json`, `secrets.json`. Export is explicit, user-initiated, and excludes the API key.

## 2. Electron hardening checklist

- `BrowserWindow.webPreferences`: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webSecurity: true`, `preload` pointing at the built preload.
- `webContents.setWindowOpenHandler` denies all new windows and never opens them. External `http(s)` URLs open only through the confirmed `open_url` tool or the `/search` command.
- `will-navigate` is prevented for all renderer navigation except same-URL reloads of the current app document.
- CSP in `src/renderer/index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws://localhost:* http://localhost:*; object-src 'none'; base-uri 'none'; form-action 'none'`. Renderer makes no HTTP calls, so `connect-src` is only for Vite dev HMR. Do not widen it.
- Preload exposes a closed, typed API. It never exposes `ipcRenderer`, `require`, `process`, `shell`, or a generic `invoke(channel, ...args)`.
- IPC handlers validate every input with Zod or explicit checks. Unknown channel names are impossible because channels are constants. Handler errors are converted to friendly messages; stack traces never cross IPC.
- `session.defaultSession.setPermissionRequestHandler` allows only `media` for the app's own window; denies everything else. No notifications permission is requested (native `Notification` from main does not need it on Windows).
- `app.on('web-contents-created')` is not required in v1; navigation/window guards are per-window.
- `shell.openExternal` accepts only `http:`/`https:` URLs; `open_url` tool details show the full URL in the confirmation dialog.
- `child_process.spawn` for app launch/TTS uses fixed executable paths or `powershell.exe`, `shell: false`, and never interpolates user text into arguments. TTS text is written to stdin.
- Guard script (`npm run guard`) fails the build if forbidden patterns appear in `src/`: `nodeIntegration: true`, `contextIsolation: false`, `webSecurity: false`, `sandbox: false`, `shell: true`, `execSync`, direct `exec(`, `eval(`, `new Function`, `dangerouslySetInnerHTML`, `.innerHTML =`, hardcoded API-key-looking literals, renderer importing `electron`, preload/renderer importing `@main/*`.

## 3. Tool risk model

| Tool | Risk | Confirmation | Side effect |
| --- | --- | --- | --- |
| `get_system_status` | read | auto | none |
| `open_app` | confirm | yes | launches allowlisted local app |
| `open_url` | confirm | yes | opens external browser URL |
| `web_search` | confirm | yes | opens external browser search |
| `create_note` | confirm | yes | local DB write |
| `create_todo` | confirm | yes | local DB write |
| `create_reminder` | confirm | yes | local DB write + future notification |
| `remember_fact` | confirm | yes | local DB write + future prompt context |
| `write_clipboard` | confirm | yes | overwrites clipboard |

- Confirmation timeout: 120s → deny. Closing/aborting the chat → deny.
- Only one pending confirmation at a time. Only one tool call per user message.
- Deterministic slash commands typed by the user execute without confirmation (the user explicitly invoked them). They still use the same allowlists/validation.
- No tool can delete notes/todos/memories, run commands, read files, read clipboard into the model, take screenshots, control the OS, or install software.

## 4. Prompt injection and model output

- Memory facts, conversation history, and model output are untrusted. They cannot change tool rules.
- Tool schemas and risk levels are server-side constants, never derived from model output.
- Tool names and arguments are validated with strict Zod schemas (`additionalProperties: false`). Unknown tools/fields are rejected.
- Model-requested URLs are displayed in full before opening; only http/https pass. No `file:`, `javascript:`, `data:`, or custom schemes.
- The model cannot request more than one tool per user message. Multiple tool calls cause the turn to fail with a clear message.
- The model is told never to claim an action succeeded without a tool result. The UI also shows the actual tool status.
- Markdown from the model is rendered through `MarkdownLite` AST; no raw HTML, no `dangerouslySetInnerHTML`, no image loading from model output (links are plain text). Code fences are rendered as text.
- Notes/todos/reminders content is displayed as text only.

## 5. Data handling

- DB file permissions are OS defaults under the user profile. No encryption at rest in v1 (documented limitation); the API key alone uses `safeStorage`.
- Deleting a note/todo/memory is a hard delete. Cancelled reminders remain until reset (status cancelled) but are not displayed. "Clear all data" wipes all tables, settings, and the saved key after a two-step confirmation.
- Export JSON includes conversations, messages, items, reminders, audit log, and public settings (no API key). It is written via a save dialog chosen by the user.
- Audit log: tool, truncated args summary, decision (`auto`/`approved`/`denied`/`timeout`), outcome summary, timestamp. No raw message text. Not exposed in the UI in v1.
- Provider request payload includes system prompt, last 20 messages, current message, memory facts, and tool schemas. The user is told in onboarding/settings that configured messages leave the machine to their chosen provider. No other data leaves.
- Conversation titles and content are stored locally. No cloud backup.
- "Clear all data" must also clear the in-memory API key, stop TTS, cancel timers, clear pending confirmations, reset the scheduler, and reload the renderer.

## 6. Filesystem and OS boundaries

- App launcher allowlist only: Notepad, Calculator, File Explorer, Paint. Executable paths are derived from `%WINDIR%` and fixed relative names. No user/model-provided paths. `spawn` with `detached: true`, `stdio: 'ignore'`, `shell: false`, `.unref()`.
- TTS uses `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command <constant script>`; text via stdin; rate via environment variable parsed as a number. No user text in argv.
- STT sends audio bytes to the user-configured endpoint only; max 10 MB; no local audio persistence. Recording stops on component unmount/window hide.
- No auto-start at login, no updater, no background network polling. Scheduler only uses local timers.
- Clipboard writes are limited to 10,000 chars. Clipboard reads happen only from an explicit `/clip` command or a user click, never by the model. The model has no clipboard-read tool.

## 7. Secrets

- `settings:set-api-key` accepts a string up to 4096 chars, trims it, and stores via `safeStorage.encryptString` → base64 in `secrets.json`.
- `settings:has-api-key` returns only a boolean.
- The key is never returned over IPC or rendered. The UI shows "Key saved" / "Key not saved: OS encryption unavailable".
- Provider errors must redact request headers. Do not include the key in any error string.
- Export excludes `secrets.json` entirely.
- `npm run guard` scans `src/` for `sk-...`-shaped literals. Tests and docs use fake keys such as `"test-key"`, never real or realistic keys.

## 8. Development safety

- Tests use temp dirs or `:memory:` and never touch `%APPDATA%\Nunu` or real user data.
- Dependencies stay pinned to `package.json`; adding a package requires a deliberate project change.
- CSP, Electron flags, Zod schemas, allowlists, and confirmation rules are not weakened to make a test pass.
- Do not add personal names, emails, paths, tokens, or machine identifiers to files. Never commit secrets, `.env`, user data, or API keys.
- If a change conflicts with this document, do not improvise a weaker security model.

## 9. Reporting a vulnerability

Do not open a public issue for a security problem. Use GitHub private vulnerability reporting on the repository, or contact the maintainers privately. Include the affected version, steps to reproduce, and the possible impact.

## 10. Accepted v1 limitations

- Local builds are unsigned. Release builds are signed through SignPath Foundation (see [`CODE_SIGNING.md`](CODE_SIGNING.md)). No auto-update.
- API key encrypted with OS user-bound `safeStorage`; other local data is plain SQLite/JSON.
- No sandboxing of the chosen AI provider; the user is responsible for the endpoint.
- Prompt injection cannot cause privileged actions beyond the nine confirmed tools.
- Windows only; TTS/STT/app launch are best-effort on other platforms (not supported).

# Nunu — Product Spec

**Version:** 0.1.0 (pre-build)
**Status:** Approved decisions locked. No open product questions in this document.

## 1. Vision

Nunu is a local-first personal desktop command center for Windows. It opens from a global hotkey as a frameless, glowing HUD, answers with a user-supplied AI brain, runs useful offline commands, remembers notes and facts, and hides a pile of unlockable visual toys and easter eggs.

It is open source (MIT), zero budget, single-user, and has **no backend, accounts, analytics, telemetry, or cloud sync**.

Name: **Nunu**. Tagline: **Your desktop, allegedly commanded.** The brand is locked; the calm, JARVIS-style butler wit — and the hidden Ultron Protocol's theatrical contempt — are features, not slips.

## 2. Platform and audience

- Windows 10/11 x64 is the only supported release target. Linux and macOS are out of scope.
- Single user, one machine. Data stays in `%APPDATA%\Nunu` (`app.getPath('userData')`).
- Development runtime: Node 26, npm 12, Electron 45, Windows PowerShell 5.1 for OS extras.

## 3. Core experience

1. Nunu starts minimised to the system tray. `Ctrl+Shift+Space` (global) shows or hides the HUD.
2. The HUD is a dark glass, cyan "Arc-HUD" interface: custom title bar, left icon rail, main stage, live clock, animated core orb, particle field, scanlines, pointer glow, and optional synthesized sound effects.
3. On first launch, a short boot animation plays, then a 3-step onboarding asks for the AI provider and preferences.
4. The user types or speaks in the composer.
   - Input starting with `/` is a **deterministic command** handled locally. It never calls the AI.
   - Any other input is sent to the configured **OpenAI-compatible** Chat Completions provider.
   - The AI can request at most **one desktop action per user message**; every action except `get_system_status` requires explicit user confirmation.
5. Views available from the rail: **Chat, Notes, Todos, Reminders, Memory, Vault, Settings**.

## 4. Feature list (v1.0)

### 4.1 Offline core (no API key required)

- Slash commands (exact syntax in `ARCHITECTURE.md` §7):
  `/help`, `/clear`, `/new`, `/theme`, `/ultron`, `/fx`, `/sound`, `/tts`, `/focus`, `/shortcuts`,
  `/note`, `/notes`, `/todo`, `/todos`, `/remember`, `/memories`, `/forget`, `/timer`, `/cancel`,
  `/remind`, `/reminders`, `/timers`, `/clip`, `/copy`, `/open`, `/search`, `/status`.
- Notes with create, search, delete. Todos with add, toggle done, delete. Memory facts with add and forget.
- Timers (`/timer 10m stretch`) and clock reminders (`/remind 18:30 call mom`), scheduled in the main process, surviving a restart. Firing shows a native notification, an in-app toast, and a chime.
- Clipboard read/write, allowlisted app launch, DuckDuckGo web search in the default browser, system status readout.

### 4.2 AI brain

- One OpenAI-compatible Chat Completions adapter:
  `POST {baseUrl}/chat/completions`, `Authorization: Bearer <key>` when a key exists, SSE streaming, optional native tool calling.
- User configures `baseUrl`, `model`, optional API key, temperature (0–2, default 0.6), max tokens (64–8192, default 1024).
- Presets in onboarding: **Free LLM API (OpenAI-compatible)** (empty base URL and model, user fills both) and **Ollama (local)** (`http://127.0.0.1:11434/v1`, model `llama3.2`, no key required).
- "Test connection" sends one tiny non-streaming request and reports latency or a plain-language error.
- Conversations and messages are persisted in SQLite. A history drawer lists conversations newest-first and lets the user switch or start a new one. Titles are the first 48 characters of the first user message.
- Context sent to the provider: system prompt + up to 20 most recent messages of the active conversation + current user message.
- Persona: **Nunu** speaks like a polished British AI butler in the classic JARVIS style — calm, unflappable, formal but not stiff, with dry understated wit, precise options, and `sir` as the signature address used naturally in most replies. The hidden **Ultron Protocol** switches to a theatrical, sardonic rogue-AI style: articulate, menacing, contemptuous, fond of rhetorical questions, and blisteringly rude. Neither persona uses narrative stage directions, action beats, or roleplay tags (for example, "He tilts his head to the side."); replies are spoken text only.
- AI is optional. Without a complete provider config, plain text shows a clear "AI brain is offline — configure it in Settings" assistant notice while slash commands still work.

### 4.3 Safe desktop actions

The AI can propose exactly these tools, with Zod-validated arguments:

| Tool | Risk | What it does |
| --- | --- | --- |
| `get_system_status` | read (auto) | Returns app version, platform, CPU model, memory totals/free, uptime |
| `open_app` | confirm | Opens `notepad`, `calculator`, `explorer`, or `paint` using fixed Windows paths |
| `open_url` | confirm | Opens an `http(s)` URL in the default browser |
| `web_search` | confirm | Opens `https://duckduckgo.com/?q=<encoded query>` in the default browser |
| `create_note` | confirm | Creates a note |
| `create_todo` | confirm | Creates a todo |
| `create_reminder` | confirm | Schedules a reminder `inMinutes` (1–10080) from now |
| `remember_fact` | confirm | Stores a memory fact |
| `write_clipboard` | confirm | Replaces clipboard text (max 10,000 chars) |

Rules: one tool call per user message; confirmations time out and auto-deny after 120 seconds; the LLM never receives raw shell, filesystem, or PowerShell access; every proposal and decision is written to the audit log.

### 4.4 Voice and sound

- **TTS:** Windows SAPI through `powershell.exe` (offline, zero cost). Disabled by default. Rate is user-configurable (-2 to 2). In Ultron Protocol the effective rate is lowered by 1 (clamped to -2). A Stop control is not added to v1; replies stop on app quit or when a new reply begins.
- **STT (push-to-talk):** Optional. Mic button records `audio/webm` via `MediaRecorder`, sends bytes to the main process, which POSTs multipart form data to `{transcriptionBaseUrl || providerBaseUrl}/audio/transcriptions` with the provider API key, model from settings, and file field `file`. Result text is inserted into the composer. No wake word.
- **SFX:** fully synthesized Web Audio sounds (no audio files): `boot`, `open`, `send`, `success`, `error`, `unlock`, `ultron`, `focus`. Volume 0–1 (default 0.5), toggleable. Browser autoplay rules may silence the very first sound before the first user gesture; this is accepted.
- OS-level speech recognition, wake words, and custom sound packs are out of scope.

### 4.5 Productivity panels

- **Notes:** search box, new-note input, list newest first, delete with inline confirm (two-click).
- **Todos:** add input, checkbox list (open first, then done), delete.
- **Reminders:** list scheduled timers/reminders with due time and countdown label, cancel button. Fired/cancelled items are not listed.
- **Memory:** add fact, list facts, forget. Facts are injected into the system prompt (newest 20, max 4000 characters total).
- **Vault:** all 8 achievements with locked/unlocked state, stats, and theme unlock hints.

### 4.6 Flash, gimmicks, and easter eggs (do not hold back)

All of these are in scope:

- Boot sequence with staged status lines and skip on any key/click.
- Reactive **Core Orb** with five states: `idle`, `listening`, `thinking`, `speaking`, `alert`.
- Canvas **particle field** that shifts speed/colour with core state and theme.
- Scanlines, film grain, vignette, and a pointer-follow spotlight (pure CSS, no image assets).
- Synthesized **sound effects** and button click ripples.
- Custom title bar with live clock, date, view label, and window controls.
- **Theme packs:** `arc` (default cyan), `synthwave` (magenta/cyan), `ghost` (silver/white), `ultron` (crimson/gunmetal, locked), `overdrive` (gold/amber, locked).
- **FX intensity:** `full`, `subtle`, or `off`; honours OS reduced-motion preference and the in-app reduced-motion toggle. `off`/reduced-motion disables particles, scanlines, grain, glitch transitions, screensaver motion, boot delay, and ripple.
- **Command palette** (`Ctrl+K`): fuzzy search over navigation, actions, and all slash commands.
- **Focus mode:** `/focus 25m` or quick action; starts a 1–120 minute session with a full-stage overlay, breathing orb, countdown ring, and a completion chime + achievement.
- **Ultron Protocol easter egg:** click the Core Orb 5 times within 3 seconds. First unlock plays a glitch transition, switches to the crimson `ultron` theme, shows an original unlock toast, and grants the `ultron` achievement. Toggle later with `/ultron` (switches between `ultron` and `arc`). While `ultron` is active: persona prompt switches to a blisteringly rude, insulting, sardonic tone (every reply should land an insult while still doing the job; harmful requests are refused with pure contempt — mocking the user as too pathetic to do their own dirty work, never with an ethics lecture), effective TTS rate is lowered by 1, CoreDeck shows `PEACEKEEPING PROTOCOL: ACTIVE`, and the particle field turns crimson. Permissions and confirmations never change.
- **Overdrive easter egg:** enter the Konami sequence `↑ ↑ ↓ ↓ ← → ← → B A` anywhere in the main window. Unlocks `overdrive`, switches to it, shows a toast, grants the `overdrive` achievement. Selecting another theme leaves Overdrive.
- **Idle screensaver:** after 120 seconds without input, while the window is visible, nothing is streaming, and no modal/overlay is open, show a full-stage clock + rotating rings standby screen. Any pointer/key/button input dismisses it.
- **Compact Orb mode:** tray/menu action shrinks the window to a 132×132 always-on-top orb-only window; clicking (without dragging) restores the full 1240×800 HUD. `/compact` is not a command in v1; the tray menu and a CoreDeck button trigger it.
- **Keyboard shortcuts overlay** (`?` key when composer is not focused, or `/shortcuts`).
- **Conversation history drawer** inside Chat.
- **CoreDeck** at the right of Chat: large orb, state text, live clock, quick actions, tip ticker.
- **Achievements:** 8 achievements with toast + unlock sound:

| ID | Title | Unlock rule |
| --- | --- | --- |
| `first-light` | First Light | Onboarding marked complete |
| `first-word` | First Word | First non-command message sent |
| `first-command` | Chain of Command | First successful main-scope slash command |
| `first-note` | Field Notes | First note created |
| `first-focus` | Deep Work | First focus session completed |
| `ultron` | Peacekeeping Protocol | Ultron Protocol unlocked |
| `overdrive` | Maximum Overdrive | Konami sequence entered |
| `archivist` | Archivist | 5 notes created in total (stat counter) |

### 4.7 Window, tray, shortcuts

- Frameless 1240×800 window, min 1024×680, background `#04070f`.
- Close button and `Alt+F4` hide to tray; only tray menu **Quit Nunu** ends the process. Tray menu: **Open Nunu**, **Compact Orb**, **Quit Nunu**.
- Tray icon: `resources/tray.png`. Tray click shows and focuses the HUD.
- Global shortcut: `Ctrl+Shift+Space`, registered at launch; failure logs a warning and does not crash.
- In-app shortcuts: `Ctrl+K` command palette, `Ctrl+,` Settings, `Ctrl+N` new chat, `Esc` closes the topmost overlay/palette, `?` opens the shortcuts overlay when the composer is not focused.

## 5. Onboarding

Three steps in one modal, skippable at any point; skipping keeps defaults and still sets `onboardingComplete: true`:

1. **Welcome:** Nunu name, one-line pitch, "Initialize" button.
2. **Brain:** preset select (`Free LLM API` / `Ollama (local)`), base URL, model, API key (password field, optional for Ollama), **Test connection** button (shows pass/fail + latency). Saving stores the key via OS encryption. User may continue without configuring.
3. **Preferences:** theme (arc/synthwave/ghost), sound on/off, speak replies aloud on/off, FX intensity. Finish writes settings and unlocks `first-light`.

## 6. Explicit non-goals for v1.0

- Always-on wake word, cloud sync, mobile app, plugin marketplace, multi-user profiles, auto-update, code signing, Linux/macOS packaging, GitHub release automation (PR/issue bots, deployment bots), telemetry, analytics, remote logging, raw LLM shell/file access, arbitrary custom tool creation.

## 7. Definition of done for v1.0

- `npm run verify` passes.
- `npm run smoke` launches the packaged-after-build app and confirms the HUD renders.
- `npm run package:win` produces a Windows installer or portable exe under `release/`.
- `docs/QA_CHECKLIST.md` has been completed by hand.

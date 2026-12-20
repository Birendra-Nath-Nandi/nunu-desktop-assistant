# Nunu — Locked Decisions (ADRs)

These are the locked decisions for v1.0.

| # | Decision | Reason |
| --- | --- | --- |
| D01 | Product name **Nunu**, tagline **Your desktop, allegedly commanded.** | Original parody branding: a local-first desktop assistant with a dry, passive-aggressive streak. Ultron Protocol remains a fan-mode easter egg with original art and lines. |
| D02 | Windows 10/11 x64 only in v1 | Zero-budget pet project; SAPI/TTS and app launch are Windows-specific. |
| D03 | Electron 45 + electron-vite + React 19 + TypeScript 5.9 | One language for main/preload/UI; smallest toolchain risk. Tauri rejected for Rust/toolchain risk. |
| D04 | Plain CSS + tokens, no Tailwind/Framer/UI kit | Bespoke HUD without version-specific config traps; fewer dependencies. Fonts bundled via Fontsource. |
| D05 | `node:sqlite` (`DatabaseSync`), not `better-sqlite3`/ORM | Built into Electron 45's Node 24; verified working; zero native rebuilds. |
| D06 | OpenAI-compatible Chat Completions only, user-supplied key/base URL/model | Works with free LLM API keys, OpenRouter/Groq/Gemini-compatible endpoints, and local Ollama (`/v1`). No vendor lock-in, no bundled secrets. |
| D07 | API key encrypted via Electron `safeStorage`; memory-only fallback | Local-first privacy; plaintext never written. |
| D08 | Deterministic slash commands only (no natural-language local parser) | Predictable, testable offline; plain text goes to AI. |
| D09 | AI tools: registry of 9, one tool call per user message, native OpenAI tool calling, all but `get_system_status` confirmed | Safe, simple loop, works with free tool-capable models; avoids multi-tool orchestration. |
| D10 | No raw shell/PowerShell/filesystem tool; launcher allowlist of 4 apps | Keeps prompt injection impact tiny. |
| D11 | SQLite schema v1 with 5 tables (`items`, `conversations`, `messages`, `reminders`, `audit_log`) | Simple generic items table covers notes/todos/memory; fewer repos. |
| D12 | Settings in `settings.json`, secrets in `secrets.json`, main DB in `nunu.db` under userData | Atomic file writes for settings; key isolated from exported data. |
| D13 | Zustand stores: `uiStore`, `settingsStore`, `chatStore`, `toastStore`, `focusStore`, `actionStore` | Minimal global state; pure reducers testable in node. |
| D14 | Synthesized Web Audio SFX only; Windows SAPI TTS; optional OpenAI-compatible STT push-to-talk; no wake word | Zero-budget, no binary audio assets, no always-on microphone. |
| D15 | 5 themes, 4 unlocks default (`arc`, `synthwave`, `ghost`), Ultron via 5 core clicks in 3s, Overdrive via Konami | Flashy with clear, testable unlock mechanics. |
| D16 | 8 achievements, cosmetic only; renderer may unlock any valid ID via IPC | No security boundary; main auto-unlocks command/chat/note/first-light/archivist events. |
| D17 | Tests = Vitest node only; UI checked by typecheck/build/manual checks; smoke = Playwright Electron (playwright-core, no browser download) | Keeps tests fast and offline; avoids jsdom/Testing Library overhead. |
| D18 | No new dependencies after baseline | Keeps the dependency surface small and predictable. |
| D19 | Model context = system prompt + last 20 conversation messages + current message; memory newest 20 facts within 4000 chars; history stored forever locally | Simple, bounded tokens, predictable tests. |
| D20 | Reminder/timer scheduling in main with persisted rows; overdue items fire at startup | Survives reloads; no background service needed. |
| D21 | Windows package (NSIS + portable) via electron-builder; local builds unsigned, release builds signed through SignPath Foundation | Free OSS signing removes the unknown-publisher warning; SignPath Foundation is the publisher. |
| D22 | English only, 24-hour clock, DuckDuckGo search, ISO-like local display `DD MMM YYYY` | No localization or search-provider settings in v1. |

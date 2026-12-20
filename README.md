# Nunu

**Your desktop, allegedly commanded.** Nunu is a local-first, HUD-styled personal desktop assistant for Windows with an OpenAI-compatible AI brain, safe desktop actions, voice, memory, and an unreasonable amount of shiny nonsense — plus a hidden Ultron Protocol it will bring up later.

- Open source, MIT, zero budget, no accounts, no telemetry, no cloud backend. Nunu has no idea what to do with your data because it never receives any.
- Works offline for notes, todos, memory, timers, reminders, app launch, search, clipboard, and system status. It will still act unimpressed.
- Bring your own free LLM API key (any OpenAI-compatible endpoint) or run Ollama locally.

## Quick start

```powershell
npm install
npm run dev
npm run verify
```

- Requires Windows 10/11, Node 26+, npm 12+.
- `npm run verify` runs guard → typecheck → lint → tests → build.
- `npm run package:win` builds the unsigned Windows package locally into `release/`.
- Release packages are signed through SignPath Foundation. See [`docs/CODE_SIGNING.md`](docs/CODE_SIGNING.md) for the code signing policy and release steps.

## Documentation map

| File | Purpose |
| --- | --- |
| [`DECISIONS.md`](DECISIONS.md) | Locked architecture decisions (ADRs) |
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | Feature list, copy, non-goals, definition of done |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Contracts: files, DB, IPC, API, tools, chat flow |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Threat model, tool risk tiers, secrets, privacy |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Arc-HUD tokens, layout, FX, motion, sound, easter eggs |
| [`docs/STACK.md`](docs/STACK.md) | Pinned dependencies, scripts, environment |
| [`docs/TESTING.md`](docs/TESTING.md) | Verification loop and test rules |
| [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md) | Manual release checklist |
| [`docs/CODE_SIGNING.md`](docs/CODE_SIGNING.md) | Code signing policy and signed release setup |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Setup, checks, and pull request rules |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Community behavior rules |

## What v1.0 includes

- **HUD:** boot sequence, reactive core orb, particle field, scanlines/grain/vignette, pointer glow, ripples, custom title bar, nav rail, live clock, toasts.
- **Brain:** OpenAI-compatible streaming chat, conversation history, memory-aware system prompt, Test connection, onboarding, TTS, optional push-to-talk. Nunu speaks with a calm, dry JARVIS-style butler voice and uses `sir` as its signature address; the hidden Ultron Protocol switches to theatrical, blisteringly rude contempt. Neither uses narrative stage directions or roleplay action beats.
- **Offline commands:** `/help`, `/note`, `/notes`, `/todo`, `/todos`, `/remember`, `/memories`, `/forget`, `/timer`, `/cancel`, `/remind`, `/reminders`, `/clip`, `/copy`, `/open`, `/search`, `/status`, `/theme`, `/ultron`, `/fx`, `/sound`, `/tts`, `/focus`, `/shortcuts`, `/clear`, `/new`.
- **Safe actions:** nine typed tools; all except system status need confirmation; audited; one per message; no raw shell.
- **Productivity panels:** Notes, Todos, Reminders, Memory, Vault (achievements), Settings.
- **Shine:** five themes, FX intensity, focus overlay, idle standby screen, command palette, shortcuts overlay, compact orb mode, tray + global hotkey.
- **Easter eggs:** Ultron Protocol (five core clicks; crimson HUD, blisteringly rude persona, deeper voice) and Overdrive (Konami sequence).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup, checks, and pull request rules. Use the GitHub issue templates for bugs and feature requests. Report security problems as described in [`docs/SECURITY.md`](docs/SECURITY.md).

## Privacy

Nunu stores data locally in `%APPDATA%\Nunu` (`nunu.db`, `settings.json`, `secrets.json`). The API key is encrypted with Electron `safeStorage`. Messages leave your machine only when you send them to the provider you configured (and audio only when you record push-to-talk with transcription enabled). There is no telemetry; Nunu judges you locally, free of charge. See [`docs/SECURITY.md`](docs/SECURITY.md).

## License

MIT — see [`LICENSE`](LICENSE). Nunu accepts zero liability for its tone.

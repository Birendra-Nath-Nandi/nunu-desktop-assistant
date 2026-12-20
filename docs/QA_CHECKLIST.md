# Nunu — Manual QA Checklist (v1.0)

Run before a release, on Windows 10/11, with `npm run build` complete.

## Launch & window
- [ ] `npm run dev` opens a frameless 1240×800 window with no blank screen or console errors.
- [ ] Boot sequence plays, can be skipped, and does not replay on route changes.
- [ ] Custom minimise/maximise/restore/close buttons work. Close hides to tray; tray **Quit Nunu** exits.
- [ ] Tray icon is the arc mark; tray click restores/focuses; **Compact Orb** shrinks to 132×132 and clicking restores.
- [ ] `Ctrl+Shift+Space` shows/hides the window; registering failure (if simulated) does not crash.
- [ ] Resize to 1024×680: no clipped composer, rail, titlebar, or settings tabs.

## Visuals
- [ ] Core orb shows idle, thinking, speaking, and alert states without layout shift.
- [ ] Particle field, scanlines, grain, vignette, pointer glow appear at Full FX.
- [ ] Subtle FX reduces effects; Off FX removes motion/particles/ripples; OS reduced-motion is honoured.
- [ ] All five themes render readable text and distinct accents.
- [ ] Theme switch to Ultron/Overdrive plays the glitch transition (or a simple fade at reduced motion).
- [ ] Toasts stack max 4, auto-dismiss, and error toasts use `role="alert"`.
- [ ] Idle 120s shows the standby clock; any input dismisses it.
- [ ] Focus overlay countdown, pause/resume, stop, and completion chime work.

## Chat & commands
- [ ] `/help` lists all visible commands; `/ultron` is absent until unlocked.
- [ ] `/note`, `/notes`, `/todo`, `/todos`, `/remember`, `/memories`, `/forget` work and update panels.
- [ ] `/timer 10s test` fires a toast + Windows notification + chime after 10s.
- [ ] `/remind 23:59 test` schedules correctly; restarting the app preserves it.
- [ ] `/cancel <id>` cancels; invalid/ambiguous IDs give clear errors.
- [ ] `/clip`, `/copy hello`, `/open notepad`, `/search nunu`, `/status` work.
- [ ] Unknown command returns `Unknown command. Type /help for the list. It is shorter than guessing.`
- [ ] `/clear` clears the screen; `/new` starts a fresh conversation; history drawer switches conversations.
- [ ] Streaming reply can be stopped; partial text is handled sanely; composer re-enables.

## AI brain
- [ ] Onboarding accepts a free OpenAI-compatible base URL/model/key; Test connection reports latency.
- [ ] Ollama preset works with a local server and no API key.
- [ ] Missing config shows a friendly offline message; slash commands still work.
- [ ] 401/404/429/network errors are friendly, redacted, and do not crash.
- [ ] Memory facts appear in context (test with a fact and a question); max 20/4000 chars enforced.
- [ ] Conversation history survives restart; titles are truncated first messages.
- [ ] TTS toggle speaks final replies via SAPI; rate setting applies; Ultron lowers rate by 1.
- [ ] Push-to-talk records and transcribes when configured; unconfigured shows a clear message; mic permission denied is handled.

## Safe actions
- [ ] AI `get_system_status` runs without confirmation.
- [ ] AI `open_app`, `open_url`, `web_search`, `create_note`, `create_todo`, `create_reminder`, `remember_fact`, `write_clipboard` each show a confirmation.
- [ ] Deny → no action; timeout after 120s → no action; audit log records decision.
- [ ] Multiple tool calls in one turn are rejected with a clear message.
- [ ] Invalid args/unknown tool cannot execute.
- [ ] `open_url` only opens http/https and shows the full URL in the dialog.

## Easter eggs & achievements
- [ ] Five core clicks in 3s unlock Ultron, switch theme, show the exact toast, play the sting, unlock the achievement.
- [ ] `/ultron` toggles between ultron and arc after unlock; `/ultron` before unlock returns `Signal not found.`
- [ ] Ultron persona replies are blisteringly rude but still safe and useful; harmful requests are refused with contempt (no ethics lecture, no helpful hints); confirmations unchanged.
- [ ] Nunu replies have the calm, dry, JARVIS-style butler voice with `sir` as the signature address; neither persona emits narrative stage directions, action beats, or roleplay tags.
- [ ] Konami sequence unlocks Overdrive and its achievement.
- [ ] All 8 achievements unlock exactly once and persist; Vault shows correct locked/unlocked states.
- [ ] `first-light`, `first-word`, `first-command`, `first-note`, `first-focus`, `archivist` trigger at the specified conditions.

## Settings & data
- [ ] Appearance tab changes theme/FX/reduced motion and persists after restart.
- [ ] Voice & Sound tab toggles sound/TTS, volume, rate, transcription config.
- [ ] API key is never displayed; has-key state shows correctly; delete key works (if implemented via clear data).
- [ ] Data export writes JSON without the API key; cancel does nothing.
- [ ] Clear all data requires confirmation, wipes DB/settings/key, resets UI, and does not crash.
- [ ] Settings survives restart.

## Security & privacy
- [ ] Renderer has no Node access (`window.require` undefined; `process` undefined).
- [ ] Preload exposes only the typed API; no `ipcRenderer`.
- [ ] `npm run guard` passes.
- [ ] No network requests other than the configured provider/transcription and explicit browser opens.
- [ ] `%APPDATA%\Nunu\secrets.json` contains ciphertext, not plaintext.
- [ ] No secrets, personal data, or API keys in files.

## Packaging
- [ ] `npm run package:win` succeeds; artifact exists under `release/`.
- [ ] For a signed GitHub release: both release files show `Valid` in `Get-AuthenticodeSignature` with signer `SignPath Foundation`.
- [ ] Installed/portable app launches, shows the HUD, and stores data in `%APPDATA%\Nunu`.
- [ ] `npm run smoke` passes.
- [ ] `npm run verify` passes.

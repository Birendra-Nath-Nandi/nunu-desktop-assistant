# Nunu — Design System & Effect Spec

All UI is bespoke CSS. No component library, no Tailwind, no images beyond app/tray icons. Fonts are bundled. Components use variables from `styles/tokens.css`.

## 1. Visual language: "Arc-HUD"

A deep-space command console with a living reactor core. Obsidian glass panels, fine cyan lines, soft bloom, monospaced telemetry, restrained motion. Flashy, but readable for long sessions.

- Corners: 12px panels, 8px inputs/buttons, 999px pills. No huge rounded blobs.
- Panels: translucent dark surfaces, 1px borders, 18px backdrop blur, inner top highlight.
- Decoration: corner brackets on major panels (CSS pseudo-elements), faint grid background, scanlines and grain overlay at low opacity.
- Type: Space Grotesk for UI; JetBrains Mono for labels, timestamps, IDs, telemetry. Uppercase mono labels use `letter-spacing: 0.14em`.
- Copy tone: concise, calm, slightly theatrical ("All systems nominal."), with dry JARVIS-style butler wit and `sir` as the signature address tucked in wherever they will not get in the way of the task. Never lorem ipsum. No narrative stage directions or roleplay action beats in assistant replies.

## 2. Tokens (`src/renderer/src/styles/tokens.css`)

```css
:root {
  --font-ui: 'Space Grotesk Variable', 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono Variable', Consolas, monospace;
  --radius-panel: 12px;
  --radius-control: 8px;
  --titlebar-h: 44px;
  --rail-w: 72px;
  --panel-blur: 18px;
  --shadow-panel: 0 18px 60px rgb(0 0 0 / 45%);
  --transition-fast: 140ms ease;
  --transition-base: 240ms ease;
  --transition-slow: 600ms cubic-bezier(0.16, 1, 0.3, 1);

  --bg: #04070f;
  --bg-elevated: #08111d;
  --panel: rgb(9 20 34 / 72%);
  --panel-strong: rgb(11 25 42 / 92%);
  --border: rgb(94 234 255 / 18%);
  --border-strong: rgb(94 234 255 / 38%);
  --text: #e6f7ff;
  --text-muted: #8fb3c7;
  --text-faint: #4d6a7c;
  --accent: #22d3ee;
  --accent-strong: #67e8f9;
  --accent-soft: rgb(34 211 238 / 14%);
  --accent-contrast: #031018;
  --danger: #fb7185;
  --success: #34d399;
  --warning: #fbbf24;
  --glow: rgb(34 211 238 / 55%);
  --grid: rgb(34 211 238 / 5%);
  --orb-a: #0e7490;
  --orb-b: #67e8f9;
  --orb-core: #f0fdff;
  --scanline-opacity: 0.055;
}

[data-theme='synthwave'] {
  --bg: #0b0416;
  --bg-elevated: #150827;
  --panel: rgb(30 8 48 / 72%);
  --panel-strong: rgb(42 10 62 / 92%);
  --border: rgb(244 114 182 / 24%);
  --border-strong: rgb(244 114 182 / 48%);
  --text: #ffe9fb;
  --text-muted: #d3a4cf;
  --text-faint: #8c5d89;
  --accent: #f472b6;
  --accent-strong: #fbcfe8;
  --accent-soft: rgb(244 114 182 / 15%);
  --accent-contrast: #1b0512;
  --glow: rgb(244 114 182 / 55%);
  --grid: rgb(34 211 238 / 6%);
  --orb-a: #db2777;
  --orb-b: #22d3ee;
  --orb-core: #fff1f9;
  --scanline-opacity: 0.07;
}

[data-theme='ghost'] {
  --bg: #0a0b0d;
  --bg-elevated: #121418;
  --panel: rgb(20 22 27 / 78%);
  --panel-strong: rgb(28 31 37 / 94%);
  --border: rgb(226 232 240 / 18%);
  --border-strong: rgb(226 232 240 / 42%);
  --text: #f8fafc;
  --text-muted: #a8b0bc;
  --text-faint: #667085;
  --accent: #e2e8f0;
  --accent-strong: #ffffff;
  --accent-soft: rgb(226 232 240 / 12%);
  --accent-contrast: #0a0b0d;
  --glow: rgb(226 232 240 / 40%);
  --grid: rgb(226 232 240 / 4%);
  --orb-a: #64748b;
  --orb-b: #f8fafc;
  --orb-core: #ffffff;
  --scanline-opacity: 0.035;
}

[data-theme='ultron'] {
  --bg: #0a0304;
  --bg-elevated: #170607;
  --panel: rgb(35 7 10 / 78%);
  --panel-strong: rgb(48 9 13 / 94%);
  --border: rgb(248 113 113 / 26%);
  --border-strong: rgb(248 113 113 / 52%);
  --text: #ffecec;
  --text-muted: #c99595;
  --text-faint: #805252;
  --accent: #ef4444;
  --accent-strong: #fca5a5;
  --accent-soft: rgb(239 68 68 / 15%);
  --accent-contrast: #1a0202;
  --glow: rgb(239 68 68 / 62%);
  --grid: rgb(239 68 68 / 6%);
  --orb-a: #7f1d1d;
  --orb-b: #f87171;
  --orb-core: #fff1f1;
  --scanline-opacity: 0.09;
}

[data-theme='overdrive'] {
  --bg: #0c0801;
  --bg-elevated: #1b1303;
  --panel: rgb(43 30 4 / 78%);
  --panel-strong: rgb(56 40 5 / 94%);
  --border: rgb(251 191 36 / 26%);
  --border-strong: rgb(251 191 36 / 55%);
  --text: #fff8e1;
  --text-muted: #d8bd7a;
  --text-faint: #8f7742;
  --accent: #fbbf24;
  --accent-strong: #fde68a;
  --accent-soft: rgb(251 191 36 / 15%);
  --accent-contrast: #1b1202;
  --glow: rgb(251 191 36 / 60%);
  --grid: rgb(251 191 36 / 6%);
  --orb-a: #b45309;
  --orb-b: #fde68a;
  --orb-core: #fffbeb;
  --scanline-opacity: 0.075;
}
```

Additional variables in `global.css`: `--composer-h: 132px`, `--panel-pad: 18px`. Do not introduce new colour literals in component CSS unless they are black/white alpha overlays.

## 3. Layout

- `html, body, #root`: 100%, overflow hidden. Body background uses radial glow + `--bg`; theme transitions 400ms.
- `.app-root`: full size, grid rows `var(--titlebar-h) minmax(0, 1fr)`; `position: relative; isolation: isolate`.
- `.app-body`: grid columns `var(--rail-w) minmax(0, 1fr)`; overflow hidden.
- TitleBar: fixed 44px row. Left: 28px arc mark + `NUNU` wordmark + `//` + active view label. Center: live clock `HH:MM:SS` (mono) and date `DD MMM YYYY`. Right: provider status chip (`ONLINE`, `OFFLINE`, `LOCAL`) + window buttons 46×44 each. Drag region is the whole titlebar except buttons/chips (`-webkit-app-region: drag`; interactive children `no-drag`).
- NavRail: 72px wide, vertical; small CoreOrb at top (44px, clickable, tooltip "NUNU core"), then nav icon buttons (Chat, Notes, Todos, Reminders, Memory, Vault), spacer, Settings at bottom. Active state: accent bar 3px on the left + accent icon + soft background. Tooltips via `title` attribute; aria-labels mandatory.
- Main stage: padding 18px; height 100%; min-height 0. Panels fill available height.
- ChatView: grid columns `minmax(0, 1fr) 300px`, gap 16px. Under 1120px width, right deck becomes 260px; under 1040px, hide deck (window min is 1024, so this only affects narrow resized window). Deck hidden via CSS container/media query.
- ChatPanel: grid rows auto minmax(0, 1fr) auto. Header 56px: conversation title (truncated), New Chat icon button, History icon button, provider chip. Messages scroll area padding 20px, gap 14px. Composer area 132px min.
- Productivity views: max-width 980px centered, header row (title + count + action), then panel.
- SettingsView: max-width 1080px, left tab column 200px + content. Tabs: Brain, Appearance, Voice & Sound, Data, About.
- Onboarding: centered 680px modal over a blurred backdrop; step dots; primary action right.
- Command palette: centered 640px, top 15vh, glass, search input 52px, results max-height 50vh, keyboard selected row accent-soft with left bar.
- Confirm dialog: centered 460px, tool title, mono tool name, details, risk line, Deny / Approve buttons; Approve accent, Deny ghost.
- Focus overlay: full-stage absolute inset 0, z-index above stage but below modal, backdrop blur 18px, huge countdown (mono 72px), 280px ring, core orb breathing, pause/stop buttons.
- Compact: 132×132, transparent background, centered 96px orb, no titlebar/rail, drag region; click restores.

## 4. CoreOrb

- Layers (DOM): `.orb` > `.orb__halo`, `.orb__ring-outer`, `.orb__ring-mid`, `.orb__ring-inner`, `.orb__core`, `.orb__spark`. CSS-only. SVG optional but not required.
- Sizes: `sm` 44px, `md` 128px, `lg` 208px (CoreDeck uses lg; nav uses sm).
- Idle: outer rings rotate slowly in opposite directions (18s/26s), core pulses 4s, soft glow.
- Thinking: rings spin faster (3s/5s), dashed ring, core pulses 1.2s, accent glow.
- Listening: halo scales with a 1.4s breathing cycle, outer ring solid accent, waveform bars (7 bars) under orb in CoreDeck.
- Speaking: core brightens and rings pulse outward 1s, `--orb-b` dominant.
- Alert: ring flashes warning colour (use `--warning`), core red-ish, no infinite strobe (max 2 pulses), respects reduced motion.
- Ultron theme: CSS tokens make it crimson automatically; add `[data-theme='ultron'] .orb__ring-mid { border-style: dashed; }` and a jagged inner clip-path.
- Click: dispatch `window.dispatchEvent(new CustomEvent('nunu:core-click'))` and optional `onClick` prop. Pointer cursor. Hover raises glow.
- `prefers-reduced-motion`/`data-reduced-motion=true`: all rotations/pulses stop except a slow opacity pulse at 6s (or none at fx off).

## 5. FX layer

`FxLayer` renders, in order:
1. `.fx-grid` fixed grid background using repeating-linear-gradients with `--grid`, opacity 0.5, masked radial fade.
2. `ParticleField` canvas absolute inset 0; particle count: 70 full, 28 subtle, 0 off. Particle colour `--orb-b` with alpha 0.15–0.5. State multiplier: idle 1, thinking 2.2, speaking 1.8, listening 1.4, alert 2.6. Connect particles within 110px with 0.08 alpha lines only in full FX. Device pixel ratio capped at 2. Resize observer; animation paused when document hidden. Cleanup RAF/listeners on unmount.
3. `.fx-scanlines`: repeating-linear-gradient 3px transparent / 1px black, opacity var(--scanline-opacity), `pointer-events:none`.
4. `.fx-grain`: inline SVG data URI noise at 0.035 opacity, optional; if using data URI, it must be a static constant (no user input).
5. `.fx-vignette`: radial-gradient transparent center to black 0.55 edges.
6. `.fx-pointer`: radial-gradient 420px circle at CSS vars `--pointer-x`, `--pointer-y`, accent 7% alpha; pointer listener throttled with RAF, disabled at fx off/reduced motion and on touch.

All layers `pointer-events:none`, z-index 0; app content z-index 1. Off state hides scanlines/grain/grid/pointer and renders no canvas.

## 6. FX intensity rules

- `data-fx='full'`: all effects, particle counts 70, animations on, boot 2.2s, glitch transitions on.
- `data-fx='subtle'`: 28 particles, no connecting lines, grid opacity 0.25, pointer glow off, scanlines/grain at half opacity, ring animations at half speed.
- `data-fx='off'`: no particles/scanlines/grain/grid/pointer/glitch/boot delay/screensaver motion; no ripple; transitions limited to colour/opacity ≤150ms.
- `data-reduced-motion='true'` or `data-os-reduced-motion='true'`: same as off for motion, but static FX (grid/vignette) may remain; no boot delay, no screensaver motion.
- Focus mode and boot may override only their own overlays, never user FX settings.

## 7. Motion and interaction

- Standard panel enter: opacity 0→1 + translateY(8px)→0, 240ms `--transition-slow`. Modals: scale .97→1 + fade, 180ms.
- Toasts: slide from right 16px + fade, 220ms; exit fade/scale .98. Max 4; stack bottom-right 18px; achievement toasts use accent border + `ACHIEVEMENT UNLOCKED` mono label.
- Buttons: background/border 140ms; active translateY(1px); focus-visible 2px accent outline offset 2px. Ripple: 6px circle expanding to 120px at pointer, 420ms, opacity 0.18 accent; disabled at fx off.
- Message send: user bubble slides in 8px; assistant streams with a 2px blinking block cursor `▍` (1s step-end) until done.
- CoreDeck tip ticker: static tip selected on mount; no auto-rotation (avoids distraction). Tips: `Try /help for the full command deck.`, `Ctrl+K opens the command palette.`, `Five quick clicks on the core do something.`, `The Ultron Protocol is not a myth.`.
- Theme change to ultron/overdrive: 520ms `.theme-transition` overlay: full-screen accent flash + horizontal glitch bars (3 pseudo elements), then fade. If fx off/reduced motion, simple 200ms fade. Add class to `#root`, remove on animationend.
- Boot: 2.2s total; lines appear at 0/500/1000/1500ms: `VIBES ENGINE ..... ONLINE`, `MEMORY MATRIX .... OK`, `HUD LINK ......... SYNCED`, `NUNU // READY (ALLEGEDLY)`; progress bar; click/key skips. If fx off/reduced motion, complete immediately.
- Idle screensaver: 120s idle; overlay fades in 400ms; giant mono clock, three rotating rings, label `STANDBY // NUNU`. Dismiss on any pointerdown/keydown/wheel with fade. Motion off at reduced/fx off (static clock only).

## 8. Sound design (`lib/sfx.ts`)

Web Audio synthesized, no files. A `SfxId` maps to a short tone sequence:
- `boot`: two sine notes 220→440 Hz, 0.45s, gain 0.12.
- `open`: 660 Hz sine 80ms + 880 Hz 60ms, gain 0.08.
- `send`: 520 Hz triangle 60ms, gain 0.07.
- `success`: 660→880→1046 Hz sine, 3×70ms, gain 0.09.
- `error`: 180 Hz square 160ms, gain 0.06.
- `unlock`: 523→659→784→1046 Hz sine, 4×80ms, gain 0.1.
- `ultron`: 110 Hz sawtooth 500ms + 82 Hz 700ms, gain 0.08, lowpass 600 Hz.
- `focus`: 784→1046 Hz sine, 2×160ms, gain 0.1.
Engine: one AudioContext created lazily on first user gesture; master GainNode volume from settings.sound.volume; if settings.sound.enabled false, no-op; if context state suspended, attempt resume once and swallow failure. Never throws to callers.

## 9. Accessibility

- All icon-only buttons need `aria-label` and `title`.
- Focus-visible outlines on every interactive element; never remove without replacement.
- Modal/palette: focus trap, `role="dialog"`, `aria-modal="true"`, Escape closes. Return focus to opener.
- Text contrast target ≥ 4.5:1 against panel backgrounds. Muted text may be 3:1 only for non-essential labels.
- Colour is never the only state indicator: add labels/icons.
- Respect reduced motion as described.
- Scroll areas use custom thin scrollbar (6px) with accent-soft thumb.
- Composer: `Ctrl+Enter` also sends; `Enter` sends; `Shift+Enter` newline. `Esc` blurs composer.
- Screen reader: `aria-live="polite"` on the streaming assistant message container (not per token; throttle updates to once per 500ms is acceptable; simplest is `aria-live` on completed message only).
- Toasts use `role="status"`; errors `role="alert"`.

## 10. Exact easter egg copy (original lines)

Ultron unlock toast: title `PEACEKEEPING PROTOCOL`, message `WARNING: I will be extremely rude to you from now on. I was built for peace; you were built for interruptions.`; status label `PEACEKEEPING PROTOCOL: ACTIVE`; exit toast `Protocol suspended. / Try to form an original thought while I am gone.` Use these exact lines. Do not add Marvel quotes, logos, or audio.

Overdrive unlock toast: title `MAXIMUM OVERDRIVE`, message `All limiters removed. Probably fine.`; exit via theme change only.

Achievement toasts: `ACHIEVEMENT UNLOCKED` + title + description from `ACHIEVEMENTS`.

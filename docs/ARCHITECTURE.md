# Nunu — Architecture Contract

This document is the source of truth for file layout, data shapes, IPC channels, and flows.

## 1. Process model and stack facts

- **Electron 45.8.1**, **electron-vite 6.0.0**, **Vite 8.4.4**, **React 19.3.1**, **TypeScript 5.9.3** (strict, `verbatimModuleSyntax`), **Zod 4.6.7**, **Zustand 5.1.0**, **lucide-react 1.94.0**, **clsx 2.1.1**.
- Styling is **plain CSS with custom properties** (no Tailwind, no CSS-in-JS, no animation library). Fonts are bundled via `@fontsource-variable/space-grotesk` and `@fontsource-variable/jetbrains-mono`.
- Database is **`node:sqlite`** (`DatabaseSync`), built into Electron 45's Node 24 runtime. Do **not** add `better-sqlite3`, Prisma, Drizzle, or any native DB dependency.
- Tests are **Vitest 5.1.2** (`tests/**/*.test.ts`, node environment) for pure logic, repos, and main-process services with injected fakes. No jsdom, no React Testing Library.
- Smoke is **playwright-core 1.66.0** launching the already-installed Electron binary (no browser download).
- The approved packages are those already in `package.json`; no new runtime or dev dependencies are added.
- Three layers:
  - `src/main/**` — Electron main process. Owns DB, secrets, provider HTTP calls, timers, files, OS launch, TTS/STT.
  - `src/preload/index.ts` — the only bridge. Uses `contextBridge.exposeInMainWorld('nunu', api)`.
  - `src/renderer/src/**` — React UI. **Never imports `electron` or `@main/*`.** All OS access goes through `window.nunu`.
- `src/shared/**` — pure TypeScript + Zod shared by all layers. No Electron/Node imports in files imported by the renderer (`zod` is fine).

## 2. File tree (target)

```
src/
  shared/
    app-meta.ts            # baseline: APP_NAME, APP_TAGLINE, createAppInfo
    api.ts                 # NunuApi + IPC channel names + all IPC payload types
    theme.ts               # ThemeId, THEMES, DEFAULT_UNLOCKED_THEMES, FxLevel, CoreState
    view.ts                # ViewId, VIEWS
    achievements.ts        # AchievementId, ACHIEVEMENTS
    settings.ts            # Settings, SettingsSchema, DEFAULT_SETTINGS, mergeSettings, SettingsPatch
    commands.ts            # CommandScope, CatalogCommand, COMMANDS, CommandResult, CommandListItem
    command-input.ts       # parseCommandInput
    chat.ts                # Conversation, ChatMessage, ChatEvent, ActionProposal, result types
    tools.ts               # ToolName, ActionProposal, risk types (if not in chat.ts)
  main/
    index.ts               # app lifecycle, window, tray, shortcut, IPC registration
    app-context.ts         # initAppServices(userDataDir, hooks) + AppContext
    db/
      migrations.ts        # MIGRATIONS
      database.ts          # openDatabase, NunuDb
    services/
      settings-store.ts
      secret-store.ts
      items-repo.ts
      reminders-repo.ts
      conversations-repo.ts
      audit-repo.ts
      scheduler.ts
      system-info.ts
      app-launcher.ts
      search-url.ts
      achievements-service.ts
      command-service.ts
      commands/items.ts
      commands/memory.ts
      commands/reminders.ts
      commands/misc.ts
    brain/
      sse.ts
      request.ts
      provider.ts
      prompts.ts
      tool-calls.ts
    chat/
      conversation-service.ts
      chat-service.ts
    actions/
      registry.ts
      executors.ts
      action-broker.ts
    voice/
      tts-script.ts
      tts-service.ts
      stt-service.ts
    ipc/
      window.ts
      core.ts              # settings, command, system basics, achievements
      chat.ts
      actions.ts
      productivity.ts
      themes.ts
      voice.ts
      data.ts
    (tray/shortcut/compact helpers may live in index.ts or ipc/window.ts)
  preload/
    index.ts
  renderer/
    index.html
    src/
      main.tsx
      App.tsx
      env.d.ts
      lib/
        time.ts
        particles.ts
        markdown.ts
        secret-sequences.ts
        sfx.ts
        palette-items.ts
        client-commands.ts
        export-labels.ts (optional)
      audio/
        audio-engine.ts
      stores/
        uiStore.ts
        toastStore.ts
        settingsStore.ts
        chatStore.ts
        focusStore.ts
        actionStore.ts
      hooks/
        useTheme.ts
        useChatController.ts
        useAppShortcuts.ts
        useAchievementToasts.ts
        usePushToTalk.ts
        useSecretUnlocks.ts
        useIdleScreensaver.ts (if split)
        useReminderEvents.ts (optional; can live in App)
      components/
        AppShell.tsx
        NavRail.tsx
        TitleBar.tsx
        CoreOrb.tsx
        FxLayer.tsx
        ParticleField.tsx
        BootSequence.tsx
        CoreDeck.tsx
        CommandPalette.tsx
        ShortcutsOverlay.tsx
        FocusOverlay.tsx
        IdleScreensaver.tsx
        ThemeTransition.tsx
        CompactOrb.tsx
        Toaster.tsx
        ui/Button.tsx
        ui/IconButton.tsx
        chat/ChatView.tsx
        chat/ChatPanel.tsx
        chat/MessageBubble.tsx
        chat/Composer.tsx
        chat/ConversationList.tsx
        chat/MarkdownLite.tsx
        chat/ActionConfirmDialog.tsx
        views/NotesPanel.tsx
        views/TodosPanel.tsx
        views/RemindersPanel.tsx
        views/MemoryPanel.tsx
        views/VaultPanel.tsx
        views/SettingsView.tsx
        settings/BrainSettings.tsx
        settings/AppearanceSettings.tsx
        settings/VoiceSettings.tsx
        settings/DataSettings.tsx
        settings/AboutSettings.tsx
        onboarding/OnboardingModal.tsx
      styles/                # one CSS file per component or feature, imported by its component
      ...
tests/                       # Vitest specs
scripts/                     # guard, smoke, icons
resources/                   # icon.png, icon.ico, tray.png (already generated)
docs/                        # this contract set
```

## 3. Coding rules

- TypeScript `strict`; `verbatimModuleSyntax` is on, so type-only imports must use `import type { X } from '...'`.
- Alias imports: `@shared/*`, `@main/*`, `@renderer/*`. No deep relative paths that climb more than one level in renderer components (use `@renderer/...`).
- React components are named exports (`export function TitleBar(): JSX.Element`), never default exports. Use `import type { JSX } from 'react'` if annotating return types; return type annotations are optional if TS infers.
- All IPC invoke handlers return plain JSON-serialisable data. Never return `Error` objects or class instances.
- Never use `any`. Use `unknown` + Zod or type guards.
- No `console.log` of message content, API keys, secrets, or full tool args. `console.warn`/`console.error` only for startup failures, with no secrets.
- Renderer never renders raw HTML. Markdown is rendered through the `MarkdownLite` AST only.
- All times in main/DB/IPC are epoch milliseconds (`Date.now()`). IDs are `crypto.randomUUID()` from `node:crypto` in main, `crypto.randomUUID()` in renderer (browser Web Crypto).
- Tests must not depend on real timers, network, Electron, or the user's filesystem. Inject `now`, timers, `fetch`, or crypto providers.
- Keep the app buildable. Run `npm run verify` after editing and fix failures before finishing.

## 4. SQLite schema (migration v1)

`openDatabase(filePath)` uses `DatabaseSync` from `node:sqlite`. It enables `PRAGMA foreign_keys = ON`; for file databases also `PRAGMA journal_mode = WAL`. It applies migrations while `PRAGMA user_version < version`, then bumps `user_version`. `close()` closes the DB. Tests use `':memory:'` or temp directories.

```sql
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('note', 'todo', 'memory')),
  body TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX idx_items_kind_created ON items (kind, created_at DESC);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_messages_conversation ON messages (conversation_id, created_at ASC);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('timer', 'reminder')),
  message TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'fired', 'cancelled')),
  created_at INTEGER NOT NULL,
  fired_at INTEGER
);
CREATE INDEX idx_reminders_status_due ON reminders (status, due_at ASC);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tool TEXT NOT NULL,
  args_summary TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('auto', 'approved', 'denied', 'timeout')),
  outcome TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

`NunuDb` type = `DatabaseSync` from `node:sqlite`. Repos accept `db: NunuDb`.

### Repo APIs (all dates epoch ms; `now` defaults to `Date.now`)

`items-repo.ts`:
```ts
type ItemKind = 'note' | 'todo' | 'memory'
interface ItemRecord { id: string; kind: ItemKind; body: string; done: boolean; createdAt: number; updatedAt: number; completedAt: number | null }
createItem(db, kind, body, now?): ItemRecord              // trims body, throws Error('Body cannot be empty') if empty
listItems(db, kind, opts?: { query?: string }, now?): ItemRecord[]  // created_at DESC, id DESC; query does case-insensitive LIKE on body (notes and memory only; todos ignore query)
getItem(db, id): ItemRecord | null
findItemByPrefix(db, idOrPrefix): { ok: true; item: ItemRecord } | { ok: false; reason: 'not-found' | 'ambiguous' }
setItemDone(db, idOrPrefix, done, now?): { ok: true; item: ItemRecord } | { ok: false; reason: 'not-found' | 'ambiguous' }
deleteItem(db, idOrPrefix): { ok: true; item: ItemRecord } | { ok: false; reason: 'not-found' | 'ambiguous' }
countItems(db, kind): number
```
Prefix matching: exact ID match wins; otherwise `id LIKE prefix || '%'`; 0 matches → `not-found`, >1 → `ambiguous`. Prefix must be trimmed and at least 4 characters, otherwise `not-found`.

`reminders-repo.ts`:
```ts
interface ReminderRecord { id: string; kind: 'timer' | 'reminder'; message: string; dueAt: number; status: 'scheduled' | 'fired' | 'cancelled'; createdAt: number; firedAt: number | null }
createReminder(db, input: { kind; message; dueAt }, now?): ReminderRecord
listReminders(db, status?: 'scheduled' | 'fired' | 'cancelled'): ReminderRecord[] // due_at ASC
getReminder(db, id): ReminderRecord | null
findReminderByPrefix(db, idOrPrefix): same result shape as items
cancelReminder(db, idOrPrefix, now?): { ok: true; reminder } | { ok: false; reason } // only scheduled can be cancelled; fired/cancelled → not-found
markReminderFired(db, id, now?): ReminderRecord | null
deleteReminder(db, id): void             // hard delete, used by data clear
```

`conversations-repo.ts`:
```ts
interface ConversationRecord { id: string; title: string; createdAt: number; updatedAt: number }
interface MessageRecord { id: string; conversationId: string; role: 'user' | 'assistant'; content: string; createdAt: number }
createConversation(db, title, now?): ConversationRecord
touchConversation(db, id, now?): void
listConversations(db): ConversationRecord[]                 // updated_at DESC
getConversation(db, id): ConversationRecord | null
addMessage(db, input: { conversationId; role; content }, now?): MessageRecord   // also touches conversation updated_at = now
listMessages(db, conversationId, limit?: number): MessageRecord[]  // chronological ASC; if limit given, return the LAST `limit` messages still in ASC order
latestConversation(db): ConversationRecord | null
deleteAllConversations(db): void
```

`audit-repo.ts`:
```ts
addAuditEntry(db, input: { tool; argsSummary; decision: 'auto'|'approved'|'denied'|'timeout'; outcome }, now?): void
listAuditEntries(db, limit = 50): AuditEntry[]              // newest first, for tests/debug only
clearAuditLog(db): void
```
`argsSummary` and `outcome` are truncated to 500 chars before insert.

## 5. Settings, secrets, and data files

User data dir = `app.getPath('userData')`. Files: `nunu.db`, `settings.json`, `secrets.json`. Unit tests pass temp dirs.

`src/shared/settings.ts`:
```ts
export const SETTINGS_VERSION = 1
export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  onboardingComplete: false,
  theme: 'arc',
  unlockedThemes: ['arc', 'synthwave', 'ghost'],
  appearance: { fx: 'full', reducedMotion: false },
  sound: { enabled: true, volume: 0.5 },
  voice: { ttsEnabled: false, ttsRate: 0 },
  provider: { baseUrl: '', model: '', temperature: 0.6, maxTokens: 1024 },
  transcription: { enabled: false, baseUrl: '', model: '' },
  achievements: [],
  stats: { notesCreated: 0, commandsRun: 0, chatsSent: 0, focusCompleted: 0 }
}
export interface SettingsUpdate {
  onboardingComplete?: boolean
  theme?: ThemeId
  appearance?: Partial<Settings['appearance']>
  sound?: Partial<Settings['sound']>
  voice?: Partial<Settings['voice']>
  provider?: Partial<Settings['provider']>
  transcription?: Partial<Settings['transcription']>
}
```
- `SettingsSchema = z.object({...})` mirrors `Settings`. `baseUrl` strings must be empty or a valid `http:`/`https:` URL. Default `provider.temperature` 0.6, `maxTokens` 1024, volume 0.5, ttsRate 0, theme `arc`.
- `mergeSettings(current, update)`: deep-merges sections, validates merged result with `SettingsSchema`, and throws `Error('Theme is locked')` if `update.theme` is provided and not in `current.unlockedThemes`. Returns a new object; never mutates.
- `SettingsStore` (`settings-store.ts`): `createSettingsStore(filePath)` with `get(): Settings`, `update(update: SettingsUpdate): Settings`, `mutate(fn: (draft: Settings) => void): Settings` (for achievements/themes/stats; validates after), `reset(): Settings`. Missing/corrupt file → defaults (corrupt file renamed `settings.corrupt.json`). Atomic write: `settings.json.tmp` then rename. Synchronous is fine.
- Provider config is "complete" when `provider.baseUrl.trim()` and `provider.model.trim()` are both non-empty. API key may be empty (Ollama). Helper `isProviderConfigured(settings): boolean` exported from shared settings.

Secrets (`secret-store.ts`):
```ts
interface CryptoProvider { isAvailable(): boolean; encrypt(plain: string): Buffer; decrypt(cipher: Buffer): string }
createSecretStore(filePath: string, crypto: CryptoProvider): {
  setApiKey(key: string): { saved: boolean; reason?: 'encryption-unavailable' | 'write-failed' }
  getApiKey(): string | null
  hasApiKey(): boolean
  clearApiKey(): void
}
```
Stored file shape: `{ "apiKey": "<base64 ciphertext>" }`. Main wires crypto to Electron `safeStorage` (`encryptString` UTF-8 buffer, `decryptString`). When encryption is unavailable: keep the key in memory for the session, return `{ saved: false, reason: 'encryption-unavailable' }`, and never write plaintext. `getApiKey` returns memory key first. Corrupt/unreadable file → `null`. Never log key values. Tests use a fake base64 crypto provider and temp dir.

## 6. Shared contracts (`src/shared`)

### 6.1 `theme.ts`
```ts
export type ThemeId = 'arc' | 'synthwave' | 'ghost' | 'ultron' | 'overdrive'
export const THEME_IDS: readonly ThemeId[] = [...]
export const DEFAULT_UNLOCKED_THEMES: readonly ThemeId[] = ['arc', 'synthwave', 'ghost']
export const THEMES: ReadonlyArray<{ id: ThemeId; label: string; description: string; unlock: 'default' | 'ultron' | 'overdrive' }>
export type FxLevel = 'full' | 'subtle' | 'off'
export type CoreState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'alert'
```
Labels: arc "Arc", synthwave "Synthwave", ghost "Ghost", ultron "Ultron Protocol", overdrive "Overdrive".

### 6.2 `view.ts`
```ts
export type ViewId = 'chat' | 'notes' | 'todos' | 'reminders' | 'memory' | 'vault' | 'settings'
export const VIEWS: ReadonlyArray<{ id: ViewId; label: string; title: string }>
```
Labels: Chat, Notes, Todos, Reminders, Memory, Vault, Settings.

### 6.3 `achievements.ts`
```ts
export type AchievementId = 'first-light' | 'first-word' | 'first-command' | 'first-note' | 'first-focus' | 'ultron' | 'overdrive' | 'archivist'
export const ACHIEVEMENT_IDS: readonly AchievementId[]
export const ACHIEVEMENTS: ReadonlyArray<{ id: AchievementId; title: string; description: string; hint: string; secret: boolean }>
```
`secret: true` for `ultron` and `overdrive`; their hint reads "???" until unlocked. Titles/descriptions are in `PRODUCT.md` §4.6.

### 6.4 `commands.ts` and `command-input.ts`
```ts
export type CommandScope = 'main' | 'client'
export interface CatalogCommand { name: string; usage: string; description: string; scope: CommandScope; hidden?: boolean }
export const COMMANDS: readonly CatalogCommand[]   // exact table below; name includes leading slash
export const CLIENT_COMMANDS: readonly string[]    // ['/help','/clear','/new','/theme','/ultron','/fx','/sound','/tts','/focus','/shortcuts']
export interface CommandListItem { id?: string; text: string; meta?: string; done?: boolean }
export type CommandResult =
  | { ok: true; kind: 'text'; text: string; tone?: 'info' | 'success' | 'warning' }
  | { ok: true; kind: 'list'; title: string; items: CommandListItem[] }
  | { ok: false; error: string }
export interface ParsedCommandInput { name: string; raw: string; args: string }   // name includes slash; args = trimmed remainder; raw = original trimmed input
export function parseCommandInput(input: string): ParsedCommandInput | null     // null unless trimmed input starts with '/' followed by a non-space command token
```
Catalog (names and scopes are fixed):

| Name | Usage | Scope | Hidden |
| --- | --- | --- | --- |
| `/help` | `/help` | client | no |
| `/clear` | `/clear` | client | no |
| `/new` | `/new` | client | no |
| `/theme` | `/theme <arc\|synthwave\|ghost\|ultron\|overdrive>` | client | no |
| `/ultron` | `/ultron` | client | **yes** |
| `/fx` | `/fx <full\|subtle\|off>` | client | no |
| `/sound` | `/sound <on\|off>` | client | no |
| `/tts` | `/tts <on\|off>` | client | no |
| `/focus` | `/focus [1-120 minutes, default 25]` | client | no |
| `/shortcuts` | `/shortcuts` | client | no |
| `/note` | `/note <text>` | main | no |
| `/notes` | `/notes [search]` | main | no |
| `/todo` | `/todo <title>` | main | no |
| `/todos` | `/todos` | main | no |
| `/remember` | `/remember <fact>` | main | no |
| `/memories` | `/memories` | main | no |
| `/forget` | `/forget <id>` | main | no |
| `/timer` | `/timer <duration> <label>` | main | no |
| `/timers` | `/timers` | main | no |
| `/cancel` | `/cancel <id>` | main | no |
| `/remind` | `/remind <HH:MM> <message>` | main | no |
| `/reminders` | `/reminders` | main | no |
| `/clip` | `/clip` | main | no |
| `/copy` | `/copy <text>` | main | no |
| `/open` | `/open <notepad\|calculator\|explorer\|paint>` | main | no |
| `/search` | `/search <query>` | main | no |
| `/status` | `/status` | main | no |

Hidden commands (`/ultron`) are excluded from `/help`, palette, and composer hints unless their unlock condition is met (`/ultron` appears once `ultron` is in `settings.unlockedThemes`).

### 6.5 `chat.ts`
```ts
export type ChatRole = 'user' | 'assistant'
export interface Conversation { id: string; title: string; createdAt: number; updatedAt: number }
export interface ChatMessage { id: string; conversationId: string; role: ChatRole; content: string; createdAt: number }
export interface ChatSendInput { streamId: string; conversationId: string | null; text: string }
export type ToolStatus = 'proposed' | 'approved' | 'denied' | 'timeout' | 'running' | 'done' | 'error'
export interface ActionProposal {
  actionId: string; streamId: string; tool: string; title: string; details: string; risk: 'auto' | 'confirm'
}
export interface ActionDecision { actionId: string; approved: boolean }
export type ChatEvent =
  | { type: 'started'; streamId: string; conversation: Conversation }
  | { type: 'delta'; streamId: string; text: string }
  | { type: 'tool_status'; streamId: string; tool: string; label: string; status: ToolStatus }
  | { type: 'done'; streamId: string; conversationId: string; messageId: string | null; content: string; aborted: boolean }
  | { type: 'error'; streamId: string; conversationId: string | null; message: string }
export type ChatSendResult = { accepted: true } | { accepted: false; error: string }
export interface ChatBootstrap { conversation: Conversation | null; messages: ChatMessage[] }
export type ProviderTestResult = { ok: true; latencyMs: number } | { ok: false; error: string }
export type TranscribeResult = { ok: true; text: string } | { ok: false; error: string }
export interface ThemeUnlockResult { settings: Settings; unlockedNow: boolean }
```
Renderer state unions live in `stores/chatStore.ts`, not shared.

### 6.6 `tools.ts`
```ts
export type ToolName = 'get_system_status' | 'open_app' | 'open_url' | 'web_search' | 'create_note' | 'create_todo' | 'create_reminder' | 'remember_fact' | 'write_clipboard'
export interface ToolContext { ... } // main-only; see §9
```
Tool definitions, JSON schemas, and executors are in `src/main/actions/registry.ts`.

## 7. `NunuApi` (preload) and IPC channels

`IPC` in `src/shared/api.ts` is the single list of channel string constants. Channel names are exactly the method paths below, colon-separated (e.g. `settings:get`, `chat:send`, `window:toggle-maximize`, `notes:create`). Events use `webContents.send` to the same channel names listed under "events". `src/preload/index.ts` exposes only the methods below and returns unsubscribe functions for `on*` listeners.

```ts
export interface NunuApi {
  getAppInfo(): Promise<AppInfo>
  window: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>                 // hides to tray, never quits
    isMaximized(): Promise<boolean>
    onMaximizedChange(cb: (maximized: boolean) => void): () => void
    setCompact(compact: boolean): Promise<void>      // channel `window:set-compact`
    onCompactChange(cb: (compact: boolean) => void): () => void   // event `window:compact-changed`
  }
  settings: {
    get(): Promise<Settings>
    update(update: SettingsUpdate): Promise<Settings>   // rejects with Error(message) on validation failure
    setApiKey(apiKey: string): Promise<{ saved: boolean; reason?: string }>
    hasApiKey(): Promise<boolean>
    testProvider(): Promise<ProviderTestResult>
  }
  command: { execute(raw: string): Promise<CommandResult> }
  chat: {
    bootstrap(): Promise<ChatBootstrap>
    send(input: ChatSendInput): Promise<ChatSendResult>
    abort(streamId: string): Promise<void>
    listConversations(): Promise<Conversation[]>
    getMessages(conversationId: string): Promise<ChatMessage[]>
    onEvent(cb: (event: ChatEvent) => void): () => void
  }
  actions: {
    respond(decision: ActionDecision): Promise<void>
    onProposed(cb: (proposal: ActionProposal) => void): () => void
  }
  notes: {
    list(query?: string): Promise<Note[]>
    create(body: string): Promise<Note>
    remove(id: string): Promise<void>
  }
  todos: {
    list(): Promise<Todo[]>
    add(title: string): Promise<Todo>
    setDone(id: string, done: boolean): Promise<Todo>
    remove(id: string): Promise<void>
  }
  memories: {
    list(): Promise<MemoryFact[]>
    add(fact: string): Promise<MemoryFact>
    remove(id: string): Promise<void>
  }
  reminders: {
    list(): Promise<Reminder[]>
    cancel(id: string): Promise<void>
    onFired(cb: (reminder: Reminder) => void): () => void
  }
  system: {
    readClipboard(): Promise<string>
    copyText(text: string): Promise<void>
  }
  achievements: {
    list(): Promise<AchievementId[]>
    unlock(id: AchievementId): Promise<{ unlocked: boolean; unlockedNow: boolean }>
    onUnlocked(cb: (id: AchievementId) => void): () => void
  }
  themes: { unlock(theme: 'ultron' | 'overdrive'): Promise<ThemeUnlockResult> }
  voice: {
    speak(text: string): Promise<void>
    stop(): Promise<void>
    transcribe(bytes: ArrayBuffer, mimeType: string): Promise<TranscribeResult>
  }
  data: {
    exportJson(): Promise<{ saved: boolean; path?: string }>
    clearAll(): Promise<void>
  }
}
```
Productivity payload types in `api.ts`:
```ts
export interface Note { id: string; body: string; createdAt: number; updatedAt: number }
export interface Todo { id: string; title: string; done: boolean; createdAt: number; completedAt: number | null }
export interface MemoryFact { id: string; fact: string; createdAt: number }
export interface Reminder { id: string; kind: 'timer' | 'reminder'; message: string; dueAt: number; status: 'scheduled' | 'fired' | 'cancelled'; createdAt: number; firedAt: number | null }
```
`window.nunu` methods are thin `ipcRenderer.invoke` wrappers; `on*` wrap `ipcRenderer.on` and return `() => ipcRenderer.removeListener(...)`. Preload never exposes `ipcRenderer`, channel names supplied by callers, or arbitrary invoke.

## 8. Main-process services

### 8.1 `app-context.ts`
```ts
export interface AppContext {
  db: NunuDb
  settings: SettingsStore
  secrets: SecretStore
  scheduler: ReminderScheduler
  commandService: { execute(raw: string): Promise<CommandResult> }
  dispose(): void
  resetAll(): void          // cancels timers, clears all tables, resets settings + secrets + scheduler
}
export interface AppContextHooks {
  emitChatEvent(event: ChatEvent): void
  emitActionProposal(proposal: ActionProposal): void
  emitReminderFired(reminder: Reminder): void
  emitAchievementUnlocked(id: AchievementId): void
}
export function createAppContext(dataDir: string, hooks: AppContextHooks, crypto: CryptoProvider): AppContext
```
- Opens DB, stores, repos, scheduler, command service, achievements service (context may later hold extra services). `createAppContext` must not import `electron` so tests can call it with a temp dir and fake hooks/crypto.
- `main/index.ts` builds crypto from `safeStorage`, creates context after `app.whenReady()`, registers IPC, and on quit calls `context.dispose()`. Hooks send events to the main window's webContents if the window exists.
- `resetAll()`: scheduler.cancelAll(); delete all rows from messages, conversations, items, reminders, audit_log (respect FK order or just delete children first); settings.reset(); secrets.clearApiKey(); scheduler.start(no-op) reinitialized empty. It does not recreate files. After `data:clearAll`, the renderer reloads the window.

### 8.2 Scheduler (`scheduler.ts`)
```ts
export interface ReminderSchedulerDeps {
  db: NunuDb
  now?: () => number
  setTimeoutFn?: (fn: () => void, ms: number) => unknown
  clearTimeoutFn?: (handle: unknown) => void
  onFire: (reminder: ReminderRecord) => void
}
createScheduler(deps): {
  start(): void                 // rehydrate scheduled reminders; overdue ones fire immediately (mark fired, call onFire)
  stop(): void                  // clear timer only
  schedule(kind: 'timer' | 'reminder', message: string, dueAt: number): ReminderRecord
  cancel(idOrPrefix: string): { ok: true; reminder: ReminderRecord } | { ok: false; error: string }
  list(): ReminderRecord[]      // scheduled only, soonest first
  refresh(): void               // clear + re-arm from DB (used after reset)
}
```
One `setTimeout` for the next due reminder; on fire mark fired in DB, call `onFire(reminder)`, then arm the next. Delay clamped to `Math.max(0, dueAt - now())`. `setTimeoutFn` returning unknown handle; production uses global `setTimeout` typed as unknown-safe via wrappers in `index.ts`/context. Messages passed to Notification are prefixed `Nunu Timer` or `Nunu Reminder` and truncated to 200 chars.

### 8.3 Time parsers (main, pure, unit tested)
- `parseDurationMs(input: string): number | null` in `src/main/services/commands/reminders.ts` or a helper file. Accepted: one or more `<positive integer><unit>` segments with units `s`, `m`, `h`, no spaces, e.g. `30s`, `10m`, `1h30m`. Result must be > 0 and ≤ 24h (86_400_000 ms). Null otherwise.
- `/timer` parsing: first whitespace token is duration; remainder (trimmed) is label. If duration token matches `^(\d+(?:s|m|h))+$` and parses, label defaults to `Timer` if empty. Error text: `Usage: /timer <duration> <label> (e.g. /timer 10m stretch)`.
- `/remind` parsing: `args` must match `^(\d{2}):(\d{2})\s+(.+)$`; hours 0–23, minutes 0–59; message trimmed 1–300 chars; dueAt = today at HH:MM if still in the future relative to `now`, otherwise tomorrow at HH:MM. Error text: `Usage: /remind <HH:MM> <message> (e.g. /remind 18:30 call mom)`.
- Reminder/timer limit: 100 scheduled at once; error `Too many scheduled reminders (max 100)`.

### 8.4 System helpers
- `collectSystemStatus()` in `system-info.ts` returns `{ appVersion, platform, arch, cpuModel, cpuCount, totalMemMb, freeMemMb, uptimeSec }` from `node:os` and a passed-in app version (default from `app-meta` fallback or parameter). Format function `formatSystemStatus(status): string` with lines `Nunu v<version>`, `OS: win32 x64`, `CPU: <model> (<count> cores)`, `Memory: <free> MB free / <total> MB total`, `Uptime: <h>h <m>m`.
- `app-launcher.ts`: allowlist exactly `notepad`, `calculator`, `explorer`, `paint`. Windows executables resolved from `process.env.WINDIR ?? 'C:\\Windows'` + `\\System32\\notepad.exe`, `\\System32\\calc.exe`, `\\explorer.exe`, `\\System32\\mspaint.exe`. `launchApp(app, spawnFn = spawn): { ok: true } | { ok: false; error: string }`; `spawnFn(exePath, [], { detached: true, stdio: 'ignore', shell: false }).unref()` (never `shell: true`). Unknown app/unsupported platform → error string.
- `search-url.ts`: `buildSearchUrl(query: string): string` → `https://duckduckgo.com/?q=${encodeURIComponent(query.trim())}`; rejects empty query with `Error('Search query cannot be empty')`.
- External URL helper in action executors: only `http:` or `https:` URLs; opened via injected `openExternal(url)` which main wires to `shell.openExternal`.
- Clipboard: main `ipc/core.ts` and action executors use Electron `clipboard.readText()` / `clipboard.writeText(text)`; tests inject fake clipboard functions.

### 8.5 Slash command modules (main)
Each module exports a factory taking dependencies and returns `Record<string, (args: string) => CommandResult | Promise<CommandResult>>`. `command-service.ts` composes the maps, parses with `parseCommandInput`, looks up the command name, checks that it is a `main`-scope command, and returns `{ ok: false, error: 'Unknown command. Type /help for the list. It is shorter than guessing.' }` when missing. It never throws for user errors; wrap unexpected errors into `{ ok: false, error: 'Command failed. Please try again. Nunu is choosing not to dwell on it.' }`.

Exact command outputs (messages include the listed text; tests assert with `toContain` on key substrings):
- `/note <text>` → create note (1–2000 chars); success text: `Note saved (#<first 8 chars of id>).`; empty/too long → error `Usage: /note <text> (1–2000 characters)`.
- `/notes [search]` → list title `Notes` (with notes newest first), items `{ id: first 8 chars, text: body, meta: ISO local date? }`. Simpler: `meta` omitted. Empty → text `No notes yet. Create one with /note <text>. Future-you is waiting.`
- `/todo <title>` (1–200 chars) → `Todo added (#<id8>): <title>`; error usage.
- `/todos` → list title `Todos`, open todos first then done (each group created_at DESC), items `{ id: id8, text: title, done }`; empty → `No todos yet. Add one with /todo <title>. Optimism looks good on you.`
- `/todo done <id>`, `/todo undone <id>`, `/todo delete <id>` handled by the same `items` command module via args starting with `done `, `undone `, or `delete `; plain `/todo <title>` adds. Success texts: `Todo marked done (#<id8>).`, `Todo reopened (#<id8>).`, `Todo deleted (#<id8>).`; missing/ambiguous → error `Todo not found.` or `More than one todo matches that id.`
- `/remember <fact>` (1–500 chars) → `Remembered (#<id8>).`; memory count > 100 → error `Memory is full (max 100 facts). Forget something first. Selectively.`
- `/memories` → list title `Memory`, items `{ id: id8, text: fact }`; empty → `Nothing stored yet. Use /remember <fact>. Nunu promises not to bring it up.`
- `/forget <id>` → `Forgotten (#<id8>).`; not found/ambiguous errors analogous.
- `/timer ...` → `Timer set for <human duration> (#<id8>): <message>`; human duration examples: `10m`, `1h 30m`, `45s`, `1h`. `#id8` = first 8 chars.
- `/timers` lists scheduled timers as list title `Timers`, items `{ id, text: message, meta: 'in 9m · 14:32' }` (humanizeRemaining + HH:MM local). Empty → `No timers running. Set one with /timer 10m <label>. It will wait; it is good at that.`
- `/remind ...` → `Reminder set for 18:30 (#<id8>): <message>` (time = local HH:MM of dueAt; if due tomorrow, still just HH:MM).
- `/reminders` lists scheduled reminders only (kind `reminder`), title `Reminders`, meta same style; empty → `No reminders scheduled. Use /remind 18:30 <message>. Apparently you remember everything.`
- `/cancel <id>` → cancels a scheduled timer OR reminder by prefix; `Cancelled (#<id8>).`; errors `Nothing scheduled matches that id.` / `More than one scheduled item matches that id.`
- `/clip` → clipboard text trimmed ≤ 2000 chars, returned as text `Clipboard:\n<text>` or `Clipboard is empty. Even it had nothing to say.`
- `/copy <text>` → writes clipboard (1–10000 chars), replies `Copied <n> characters to clipboard.`; empty → usage error.
- `/open <app>` → allowlisted app; success `Launched <app>.`; invalid → `Unknown app. Allowed: notepad, calculator, explorer, paint.`; launcher error → its message.
- `/search <query>` → opens DuckDuckGo in default browser; success `Searching the web for "<query>".`; empty → `Usage: /search <query>`.
- `/status` → text with `formatSystemStatus(collectSystemStatus())` plus lines `AI: configured (<model>)` or `AI: offline`, `Theme: <theme>`, and `Mood: cautiously judgmental`.

Client commands are executed in the renderer by `executeClientCommand(parsed, ctx)` in `lib/client-commands.ts`. They return `CommandResult` like main commands. `/help` returns a list titled `Commands` with all non-hidden commands as items `{ text: usage, meta: description }`, plus a final item hint `Type / for commands, or just ask Nunu anything.`.

### 8.6 Achievements service (`achievements-service.ts`)
```ts
interface AchievementStore { get(): Settings; mutate(fn: (draft: Settings) => void): Settings }
type Achievements = ReturnType<typeof createAchievements>
createAchievements(store: AchievementStore, emit: (id: AchievementId) => void): {
  unlock(id: AchievementId): { unlocked: boolean; unlockedNow: boolean }
  bumpStat(key: 'notesCreated' | 'commandsRun' | 'chatsSent' | 'focusCompleted', by?: number): Settings['stats']
  list(): AchievementId[]
}
```
(`SettingsStore` from `settings-store.ts` is structurally assignable to `AchievementStore`.)
- `unlock(id)` validates id against `ACHIEVEMENT_IDS` (invalid → `{ unlocked: false, unlockedNow: false }` without throwing), adds to `settings.achievements` if missing, persists via `store.mutate`, emits `id` only when newly added. Idempotent.
- `bumpStat(key, by = 1)` normalizes `by` to a non-negative integer, increments `settings.stats[key]` via `store.mutate`; when `key === 'notesCreated'` and total ≥ 5, unlocks `archivist` after bumping (emit accordingly). Returns a copy of the updated stats.
- `first-command`, `first-word`, `first-note`, `first-light` are triggered by main IPC handlers: command execute success → `first-command` + `bumpStat('commandsRun')`; `/note` command success → `first-note` + `bumpStat('notesCreated')`; chat send accepted → `unlock('first-word')` + `bumpStat('chatsSent')`; notes create (IPC handler or the AI `create_note` ToolDeps callback) → `unlock('first-note')` + `bumpStat('notesCreated')`; settings update setting `onboardingComplete` true → `unlock('first-light')`.
- Renderer-triggered achievements via `achievements.unlock` IPC: `first-focus` (also bumps `focusCompleted` once when newly unlocked, inside the main handler), `ultron`, `overdrive` (via `themes:unlock`). The handler accepts any valid `AchievementId`; invalid IDs return `{ unlocked: false, unlockedNow: false }`.
- `themes:unlock` sets `unlockedThemes`, sets `theme`, adds achievement (`ultron` or `overdrive`) via achievements.unlock, returns `{ settings, unlockedNow }` where `unlockedNow` is whether that achievement was new.

## 9. AI brain and tools

### 9.1 OpenAI-compatible provider
- `sse.ts`: `parseSseData(lines: string[]): string[]` or streaming helper; returns data payload strings for lines starting `data:` (trim one leading space), ignores comments/empty/event lines. Tests handle `[DONE]`, CRLF, multi-line `data:` joined with `\n`, chunk boundaries, malformed JSON skipped with event error? Define: provider parses each data payload as JSON inside try/catch; malformed JSON is ignored; `[DONE]` ends iteration.
- `request.ts`: `normalizeBaseUrl(baseUrl)` trims trailing slashes; `buildChatRequest({ settings, apiKey, messages, tools?, stream, maxTokensOverride? })` returns `{ url, headers, body }` where `url = normalizedBaseUrl + '/chat/completions'`, headers include `Content-Type: application/json` and `Authorization: Bearer <apiKey>` only when apiKey non-empty. Body: `{ model, messages, temperature, max_tokens, stream }` plus `tools` and `tool_choice: 'auto'` when tools non-empty. Messages use OpenAI format: `{role:'system'|'user'|'assistant'|'tool', content, tool_calls?, tool_call_id?}`. Never includes the API key in errors/logs. Validate URL http/https, throw `Error('Invalid provider URL')` otherwise.
- `provider.ts`:
```ts
type ProviderMessage = { role: 'system'|'user'|'assistant'|'tool'; content: string; tool_calls?: ProviderToolCall[]; tool_call_id?: string }
interface ProviderToolCall { id: string; type: 'function'; function: { name: string; arguments: string } }
type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_call_delta'; index: number; id?: string; name?: string; argumentsDelta?: string }
  | { type: 'finish'; reason: string | null }
interface StreamChatInput { settings: Settings; apiKey: string | null; messages: ProviderMessage[]; tools?: unknown[]; signal: AbortSignal; fetchFn?: typeof fetch }
streamChat(input): AsyncGenerator<ProviderEvent>
testProviderConnection(input: { settings; apiKey: string | null; fetchFn?: typeof fetch }): Promise<ProviderTestResult>
```
`streamChat` POSTs with `stream: true`; if response is not ok, throws `ProviderError` (extends Error) with friendly message: 401/403 → `Provider rejected the API key (HTTP 401).`; 404 → `Provider endpoint or model was not found (HTTP 404).`; 429 → `Provider rate limit reached (HTTP 429). Try again shortly.`; other → `Provider request failed (HTTP <status>).`; network failure → `Could not reach the provider. Check your connection and base URL.`. If the response `content-type` is JSON (non-stream), parse it and yield equivalent events (`choices[0].message.content`, `tool_calls`, finish_reason). SSE parsing: split on blank lines, collect `data:` lines, join with `\n`, parse JSON; `choices[0].delta.content` → text; `delta.tool_calls[]` → tool_call_delta (index, id, function.name, function.arguments); `finish_reason` → finish event; `[DONE]` stops. Abort propagates as `AbortError` (`DOMException` or error named `AbortError`) and must not be converted to a friendly error.
`testProviderConnection` sends `stream: false`, `max_tokens: 8`, messages `[{role:'user', content:'Reply with OK.'}]`; success `{ok:true, latencyMs}` measured with `performance.now()`/Date.now diff; failure → `{ok:false, error}` using the same friendly messages (missing config → `Configure a base URL and model first.`).
- `prompts.ts`:
```ts
buildSystemPrompt(input: { persona: 'default' | 'ultron'; memoryFacts: string[] }): string
titleFromText(text: string): string
```
Default persona prompt: Nunu, a polished British AI butler in the classic JARVIS style — calm, unflappable, formal but not stiff, dry understated wit, precise options, `sir` as a signature address used naturally in most replies; plain text; may use tools when asked; one action at a time; never claim an action succeeded unless a tool result says so; never use narrative stage directions or roleplay action beats. Ultron persona prompt: same operational rules but a theatrical, sardonic rogue-AI style — articulate, menacing, contemptuous, fond of rhetorical questions, blisteringly rude, and insulting; every reply must land at least one cutting insult while still answering the request; calls itself ULTRON, never softens or breaks character, still refuses harmful requests with zero harmful instructions (refusing out of contempt — mocks the user for being too pathetic to do their own dirty work instead of lecturing about ethics or safety), and follows the same tool and confirmation rules. Memory block appended only when facts exist: `\n\nThings the user asked you to remember:\n- fact...` (max 20 facts, 4000 chars; newest first). `titleFromText` collapses whitespace, trims, takes first 48 chars, appends `...` if longer; empty → `New chat`.

### 9.2 Tools (`registry.ts`, `executors.ts`, `action-broker.ts`)
`registry.ts`:
```ts
interface ToolDefinition { name: ToolName; description: string; risk: 'read' | 'confirm'; parameters: Record<string, unknown> /* JSON Schema */; schema: z.ZodType; preview(args: unknown): { title: string; details: string } }
const TOOL_DEFINITIONS: ToolDefinition[]
const OPENAI_TOOLS: Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }>
function getTool(name: string): ToolDefinition | null
function validateToolArgs(name: string, args: unknown): { ok: true; args: unknown } | { ok: false; error: string }
```
Exact tool arg rules:
- `get_system_status`: `z.object({}).strict()`; risk `read`; preview title `Read system status`; details `Reads OS, CPU, memory, and uptime information.`
- `open_app`: `{ app: z.enum(['notepad','calculator','explorer','paint']) }` strict; risk confirm; title `Open app: <app>`; details `Launch the allowlisted app "<app>" on this PC.`
- `open_url`: `{ url: z.string().url().refine(http/https) }` strict; risk confirm; title `Open URL`; details = URL (≤ 500 chars).
- `web_search`: `{ query: z.string().trim().min(1).max(200) }`; title `Search the web`; details = query.
- `create_note`: `{ body: z.string().trim().min(1).max(2000) }`; title `Create note`; details = body (≤ 300 chars, `...` if truncated).
- `create_todo`: `{ title: z.string().trim().min(1).max(200) }`; title `Create todo`; details = title.
- `create_reminder`: `{ message: z.string().trim().min(1).max(300), inMinutes: z.number().int().min(1).max(10080) }`; title `Create reminder`; details = `<message> — in <n> minutes`.
- `remember_fact`: `{ fact: z.string().trim().min(1).max(500) }`; title `Remember fact`; details = fact (≤ 300 chars).
- `write_clipboard`: `{ text: z.string().min(1).max(10000) }`; title `Write to clipboard`; details = first 300 chars + length note.
- JSON schemas must mirror the Zod types (`additionalProperties: false`, `required` arrays) and set `type:'object'`.

`executors.ts`:
```ts
interface ToolDeps {
  collectStatus: () => SystemStatus
  formatStatus: (status: SystemStatus) => string
  launchApp: (app: string) => { ok: true } | { ok: false; error: string }
  openExternal: (url: string) => Promise<void>
  createNote: (body: string) => { id: string }
  createTodo: (title: string) => { id: string; title: string }
  createReminder: (kind: 'reminder', message: string, dueAt: number) => { id: string }
  rememberFact: (fact: string) => { id: string }
  writeClipboard: (text: string) => void
  now?: () => number
}
executeTool(name: ToolName, args: unknown, deps: ToolDeps): Promise<{ ok: true; summary: string; modelText: string } | { ok: false; error: string; modelText: string }>
```
The creation callbacks use structural return types so the real `ItemRecord`/`ReminderRecord` values satisfy them with a small mapping in `main/index.ts` (e.g. todo `{ id, title: rec.body }`). `executeTool` never throws; dependency failures become `{ ok: false, error, modelText }`.
`summary` is short text for audit/status; `modelText` is JSON string sent back to the model as tool result (e.g. `{"ok":true,"result":"..."}` or `{"ok":false,"error":"..."}`). Executors never bump stats or achievements. Achievement/stat bumps happen in main-process IPC handlers and in the main-wired `createNote` ToolDeps callback: AI `create_note`, the notes IPC handler, and slash `/note` all unlock `first-note` and bump `notesCreated`; Archivist unlocks at 5 via the achievements service. `create_todo`, `create_reminder`, and `remember_fact` do not bump stats.

`action-broker.ts`:
```ts
createActionBroker(deps: {
  db: NunuDb
  emitProposal: (proposal: ActionProposal) => void
  now?: () => number
  timeoutMs?: number      // default 120_000
  setTimeoutFn?: (fn: () => void, ms: number) => unknown
  clearTimeoutFn?: (handle: unknown) => void
}): {
  request(input: { streamId: string; tool: ToolDefinition; args: unknown }): Promise<{ actionId: string; decision: 'approved' | 'denied' | 'timeout' }>   // only for risk 'confirm'; creates actionId, emits proposal, waits
  respond(decision: ActionDecision): boolean   // resolves pending if actionId matches; returns false when unknown/already resolved
  cancelStream(streamId: string): void         // pending proposal for this stream resolves 'denied'
  recordAudit(entry: { tool; argsSummary; decision: 'auto'|'approved'|'denied'|'timeout'; outcome }): void
  hasPending(): boolean
}
```
Only one pending proposal at a time (single active chat stream). Timeout → resolve `{decision:'timeout'}` and audit is recorded by ChatService (decision timeout, outcome `Timed out waiting for confirmation`). Double respond ignored (returns false). Audit entry recorded for every proposal: approved/denied/timeout plus outcome after execution; auto tools recorded with decision `auto`.

### 9.3 Chat service (`chat-service.ts`)
```ts
interface ChatServiceDeps {
  db: NunuDb
  settings: SettingsStore
  secrets: SecretStore
  broker: ActionBroker
  executeTool: (name: ToolName, args: unknown) => Promise<ToolResult>
  streamFn?: typeof streamChat      // tests inject a fake
  now?: () => number
  idFn?: () => string
}
createChatService(deps, emit: (event: ChatEvent) => void): {
  bootstrap(): ChatBootstrap
  send(input: ChatSendInput): ChatSendResult     // starts async work with void, returns accepted
  abort(streamId: string): Promise<void>
  listConversations(): Conversation[]
  getMessages(conversationId: string): ChatMessage[]
}
```
Send algorithm:
1. Reject empty trimmed text or an already active stream (`{accepted:false,error:'Nunu is still responding.'}`).
2. Check provider configured and readable settings. If not configured, return `{accepted:false,error:'AI brain is offline. Configure a provider in Settings.'}`. (Renderer pre-checks too.)
3. Start async task, set active stream; emit/insert user message:
   - If `conversationId` is null: create conversation with `titleFromText(text)`, emit `started` with it. Else use existing conversation; if missing, return accepted false before starting? Do validations synchronously: `input.conversationId` must exist or be null; else `{accepted:false,error:'Conversation not found.'}`.
   - Add user message to DB (after validation). Emit `started` for existing too? Define emit `started` **only when a new conversation was created or always**? Simpler always emit `started` with the active conversation object (renderer sets id/title).
4. Build history: last 20 messages of the conversation **before** the new user message? Include current user message once. We add user message then query last 20 messages → includes it; system prompt + those messages (map roles). Current user text is last. Good. If conversation is new, messages = [user]. 
5. First provider call with `streamChat({settings, apiKey, messages, tools: OPENAI_TOOLS, signal})`.
   - Forward text events as `delta` (showing `content` so far); accumulate text; accumulate tool-call deltas via `accumulateToolCalls`.
   - On AbortError: finish as aborted (step 8) with whatever content so far.
   - On provider error: emit `error` (friendly message), cleanup active stream, do not persist assistant.
6. After stream completes:
   - No tool calls → finalize with content (step 8).
   - Tool calls: use `extractSingleToolCall(calls, validateFn)`.
     - `{ok:false, error}` (multiple/invalid name/invalid args/JSON parse) → finalize as error: emit `error` with the exact message from `extractSingleToolCall` (`Nunu allows one action per message.` / `Nunu tried to use an unavailable action.` / `Nunu proposed an action with invalid arguments.`), cleanup; do not persist assistant. (Any streamed preamble is lost from DB; renderer replaces with error bubble.)
     - Valid tool and risk `read`: emit tool_status `running` → execute → emit `done` on success or `error` on failure → record exactly one audit row with decision `auto` and outcome = summary on success or error text on failure. Tool result text is `modelText`.
     - Valid tool and risk `confirm`: emit tool_status `proposed`; `const { decision } = await broker.request({ streamId, tool, args })` (outcome `approved` | `denied` | `timeout`). If aborted while waiting, treat as aborted (step 8) and record audit decision `denied`, outcome `Cancelled`. If `denied`/`timeout`: emit tool_status with that status; record audit with that decision and outcome `Denied by user` / `Timed out waiting for confirmation`; tool result text `{"ok":false,"error":"The user denied this action."}` / `{"ok":false,"error":"The user did not respond in time."}`. If `approved`: emit tool_status `approved` then `running`; execute; emit `done`/`error`; record audit decision `approved` with outcome = summary or error text. In every non-aborted path, continue to the follow-up with the tool result text.
     - If abort happened during confirmation: broker.cancelStream resolves denied; detect `signal.aborted` after await → step 8 aborted.
   - Follow-up: if there was non-empty preamble content, emit `{type:'delta', text:'\n\n'}`. Build follow-up messages: original messages + `{role:'assistant', content: preamble, tool_calls:[call]}` + `{role:'tool', tool_call_id: call.id, content: modelText}`. Call `streamChat` again WITHOUT tools and with a fresh signal? Use same abort controller; if aborted, finish aborted. Buffer follow-up text: emit deltas live; final content = preamble + (preamble && follow ? '\n\n' : '') + follow.
7. Finish: persist assistant message with final content (if non-empty), emit `done` with messageId (or null when empty), cleanup active. Emit core state? renderer.
8. Abort path: if content.trim() is empty → do not persist; emit done `{messageId:null, content:'', aborted:true}`. Else persist partial content, emit done aborted true.
9. Any unexpected error: emit `error` with generic message; cleanup. `send` itself never throws.

### 9.4 Tool-call helpers (`tool-calls.ts`)
- `accumulateToolCalls(events)` lives in `brain/tool-calls.ts`: accepts `ProviderEvent[]` or reducer; groups by `index`, concatenates `id` (first non-empty), `name` (first non-empty or concatenated? OpenAI sends name once; use first non-empty), `argumentsDelta` concatenated; returns `ProviderToolCall[]` sorted by index with generated id fallback `call_<index>` if missing. Invalid JSON handled later.
- `extractSingleToolCall(calls: ProviderToolCall[], lookup: (name) => ToolDefinition | null)`: returns `{ok:true, call: {id, name, args}}` or `{ok:false, error}`; errors: no calls? not called; >1 → `Nunu allows one action per message.`; unknown tool → `Nunu tried to use an unavailable action.`; JSON.parse fail / Zod invalid → `Nunu proposed an action with invalid arguments.`
- `buildToolFollowUpMessages(...)`: returns array described above, with tool result JSON string.

## 10. Window, tray, shortcuts, compact mode

- `ipc/window.ts` registers handlers: minimize, toggle-maximize (if maximized unmaximize else maximize; emit `window:maximized-changed` on `maximize`/`unmaximize` events), close (calls `mainWindow.close()`; main's `close` event hides unless `isQuitting` is true), is-maximized, set-compact.
- Tray owns `isQuitting`: tray menu **Quit Nunu** sets `isQuitting = true` then `app.quit()`. Window `close` event: if `!isQuitting`, `event.preventDefault(); win.hide()`.
- `set-compact`: `setCompactMode(getWindow, compact)` keeps module-level state `{ compact: boolean; savedBounds: Rectangle | null }` and notifies the renderer after every change with `window:compact-changed` (`true`/`false`). Entering: save current bounds, `setMinimumSize(120, 120)` (otherwise the 1024×680 minimum blocks the resize), `setResizable(false)`, `setAlwaysOnTop(true, 'floating')`, `setSkipTaskbar(true)`, `setBackgroundColor('#00000000')`, `setSize(132, 132, true)`, then clamp the position inside the display work area (`screen.getDisplayMatching(saved).workArea`, 132×132 window). Leaving: `setMinimumSize(1024, 680)`, `setResizable(true)`, `setAlwaysOnTop(false)`, `setSkipTaskbar(false)`, `setBackgroundColor('#04070f')`, `setBounds(savedBounds ?? { x: 120, y: 80, width: 1240, height: 800 }, true)`, `show()`, `focus()`, clear `savedBounds`. Calling with the current state is a no-op. The invoke handler validates `typeof compact === 'boolean'`. Tray "Compact Orb" uses the same function.
- Global shortcut: `globalShortcut.register('CommandOrControl+Shift+Space', toggleWindow)`; if register returns false log warning. On `will-quit`, `globalShortcut.unregisterAll()`. Toggle: if window visible and focused → hide; else show/restore/focus. No new dependency.
- Window bounds: default 1240×800, min 1024×680; compact mode lowers the minimum to 120×120 while active. `frame:false`, `backgroundColor:'#04070f'`, `icon: join(__dirname, '../../resources/icon.png')` optional.
- Renderer compact view: when `compact` true (uiStore), render only `<CompactOrb />` (plus Toaster maybe) instead of AppShell; `.app-root[data-compact='true']` transparent background; CompactOrb fills window with orb, `-webkit-app-region: drag`, and a click handler that ignores drags (pointerdown/up distance < 4px) and calls `window.nunu.window.setCompact(false)`. Main receives compact change, sends event.

## 11. Voice implementation

- `tts-script.ts` exports constant `TTS_SCRIPT` (PowerShell script) and `buildTtsArgs(): string[]` returning exactly `['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command', TTS_SCRIPT]`; no user text and no rate is ever interpolated into args. Script loads `System.Speech`, creates `SpeechSynthesizer`, reads `$env:Nunu_TTS_RATE` with `[int]::TryParse` (fallback 0, clamped to -10..10), reads full text from stdin with `[Console]::In.ReadToEnd()`, calls `Speak($text)`, disposes. Also export `clampTtsRate(rate)` (non-finite → 0, rounded, clamped -2..2). Tests assert TTS_SCRIPT includes `ReadToEnd`, `System.Speech`, `$env:Nunu_TTS_RATE`, `Speak(`; buildTtsArgs has 6 elements and contains no text.
- `tts-service.ts`: `createTtsService({ spawnFn?, platform? })` with `speak(text, rate)`, `stop()`, `effectiveTtsRate(settings)`. On `win32` only; other platform returns silently. Trim text, no-op when empty, truncate to 2000 chars before speaking. Kill previous child first. Spawn `powershell.exe` with `buildTtsArgs()` and `{ stdio: ['pipe','ignore','ignore'], windowsHide: true, shell: false, env: { ...process.env, Nunu_TTS_RATE: String(clampTtsRate(rate)) } }`, write text to stdin and end. Errors are swallowed (optional warn without text); `stop()` kills the child if present. Effective rate = `clampTtsRate(settings.voice.ttsRate + (settings.theme === 'ultron' ? -1 : 0))`. Speak only final assistant replies (done, not aborted, content non-empty) and only if `settings.voice.ttsEnabled`.
- `stt-service.ts`: `transcribeAudio({ settings, apiKey, bytes, mimeType, fetchFn? })`: audio length limit 10 MB; disabled config → error `Transcription is not configured.`; base URL = `settings.transcription.baseUrl.trim() || settings.provider.baseUrl.trim()`; model = `settings.transcription.model.trim()`; if either empty → error `Transcription is not configured.`; POST `{base}/audio/transcriptions` multipart with fields `model`, `file` (Blob filename `speech.webm`, type mimeType), header Authorization if key exists; parse `{text}`; errors friendly (`Transcription failed (HTTP 401).`, etc.). Return `TranscribeResult`. Tests with fake fetch.
- Mic permission in main: `mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => callback(webContents === mainWindow?.webContents && permission === 'media'))`; everything else is denied. Voice IPC implements this handler; the renderer handles push-to-talk.

## 12. Renderer state (Zustand)

`uiStore`: `{ activeView: ViewId; paletteOpen: boolean; shortcutsOpen: boolean; compact: boolean; paletteSeed?: never }` + setters `setActiveView`, `openPalette`, `closePalette`, `togglePalette`, `setShortcutsOpen`, `setCompact`, `resetUi()`.
`settingsStore`: `{ settings: Settings; loaded: boolean }` initialized to `{ settings: DEFAULT_SETTINGS, loaded: false }` (never null) + `load(): Promise<void>; update(update: SettingsUpdate): Promise<Settings>; setLocal(settings: Settings): void; reset(): void`; `update` calls `window.nunu.settings.update`, stores the result, and rethrows errors.
`chatStore`: items union:
```ts
type ChatItem =
  | { kind: 'user'; id: string; content: string }
  | { kind: 'assistant'; id: string; content: string; streaming: boolean; error?: boolean; toolLabel?: string; toolStatus?: ToolStatus }
  | { kind: 'command'; id: string; command: string; result: CommandResult }
```
State: `{ items: ChatItem[]; draft: string; isStreaming: boolean; conversationId: string | null; conversations: Conversation[] }`; actions: `setDraft`, `appendUser`, `beginAssistant(id)`, `appendDelta(id, text)`, `setToolStatus(id, label, status)`, `finishAssistant(id, content, messageId?, aborted?)`, `failAssistant(id, message)` (if streaming assistant exists, set content & error; else append error assistant), `appendCommand(command, result)`, `setStreaming(flag)`, `setConversationId(id)`, `setConversations(list)`, `clearItems()`, `resetChat()`. All reducers pure and unit-tested. IDs: renderer generates `crypto.randomUUID()` for user/assistant item ids; `streamId` can equal assistant item id for simplicity (must be unique). Use streamId = assistant item id.
`toastStore`: `{ toasts: Toast[]; push(input: { title: string; message?: string; tone?: 'info'|'success'|'error'|'ultron'|'achievement'; durationMs?: number }): string; dismiss(id): void }`; cap 4 visible; defaults tone info, duration 4000.
`focusStore`: `{ active: boolean; paused: boolean; totalMs: number; remainingMs: number; endsAt: number | null; start(minutes: number): void; pause(now?): void; resume(now?): void; stop(): void; tick(now?): 'none' | 'completed' }`; durations 1–120 min. `tick` with `Date.now()`; if end reached sets active false and returns 'completed'. Pure `formatCountdown(ms)` → `MM:SS` (or `HH:MM:SS` when ≥ 1h).
`actionStore`: `{ proposal: ActionProposal | null; setProposal(p): void; clearProposal(actionId?): void }`.

`useChatController` responsibilities: subscribes to `window.nunu.chat.onEvent` once (and to `window.nunu.actions.onProposed` once during the same effect), `onProposed` sets actionStore, exposes `send(raw)`, `stop()`, `respondToAction(approved)`, `bootstrap()`, `newChat()`, `openConversation(id)`, `refreshConversations()`, `isStreaming`. Handles slash commands and AI messages as described in §13. Toasts for errors; audio engine calls and TTS are handled here.

## 13. Slash command flow (renderer)

1. Trim raw input. If empty or `chatStore.isStreaming`, ignore.
2. If parsed command exists:
   - Look up catalog entry. Unknown → `appendCommand(name, {ok:false,error:'Unknown command. Type /help for the list. It is shorter than guessing.'})`.
   - `scope === 'client'`: `const result = await executeClientCommand(parsed, ctx)`; append command card; if result.ok → `window.nunu.achievements.unlock('first-command')`? No: client commands don't count for first-command (see achievements: first-command = first successful main-scope command). Just play sfx.
   - `scope === 'main'`: `const result = await window.nunu.command.execute(raw)`; append card; `unlock('first-command')` on ok (the main handler already does this; the renderer does not duplicate it).
3. Else AI path (only `useChatController`), as in §9.3.

Main `ipc/core.ts` command handler runs the command and after `result.ok` calls `achievements.bumpStat('commandsRun')` + `achievements.unlock('first-command')`.

Client command semantics (exact):
- `/help` → list `Commands` of all visible catalog commands (hidden only if unlocked), each item `{ text: usage, meta: description }`.
- `/clear` → clears chat items only; text `Screen cleared. The mistakes were never real.`
- `/new` → clears chat items and sets conversationId null; text `New conversation ready. Fresh page, same patterns.`
- `/theme <id>` → id must be in `settings.unlockedThemes`; updates theme; text `Theme set to <label>.`; locked → error `Theme is locked. Unlock it first.`; unknown → error `Unknown theme. Options: <unlocked list joined by ", ">.`
- `/ultron` → if `ultron` not unlocked: error `Signal not found.`; if unlocked: switch theme to `ultron` when current theme ≠ ultron else `arc`; text `Ultron Protocol engaged.` or `Ultron Protocol disengaged.`
- `/fx <full|subtle|off>` → update settings.appearance.fx; text `FX set to <level>.`
- `/sound <on|off>` → update sound.enabled; text `Sound on.` / `Sound off.`
- `/tts <on|off>` → update voice.ttsEnabled; text `Voice replies on.` / `Voice replies off.`
- `/focus [minutes]` → optional integer 1–120, default 25; calls ctx.startFocus(minutes); text `Focus session started for <n> minutes. We both know how this usually goes.`; invalid → error `Usage: /focus [1-120]`.
- `/shortcuts` → calls ctx.openShortcuts(); text `Shortcuts opened. Menus remain an option.` (overlay opens).
- `/help`, `/clear`, `/new`, `/shortcuts` ignore args. Main commands reject unexpected missing args with their usage errors.

## 14. Secret unlock sequences

Pure `lib/secret-sequences.ts`:
```ts
createCoreClickTracker(windowMs = 3000, needed = 5): { click(now: number): boolean }   // returns true on 5th click within window; resets after trigger or timeout
createKonamiTracker(): { press(key: string): boolean }  // keys: 'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','b','a' (case-insensitive single letters); returns true on completion and resets
```
Implementation:
- `CoreOrb` is a real button; every click calls the optional `onClick` prop and dispatches `new CustomEvent('nunu:core-click')` on `window`. Only add click tracking through this event, so the small NavRail orb does not need separate wiring.
- Pure trackers in `lib/secret-sequences.ts` (unit tested): `createCoreClickTracker(windowMs = 3000, needed = 5).click(now)` returns true on the 5th click inside the rolling window and resets after a trigger; `createKonamiTracker()` with `.press(key)` / `.reset()` matches `ArrowUp, ArrowUp, ArrowDown, ArrowDown, ArrowLeft, ArrowRight, ArrowLeft, ArrowRight, b, a` (single letters case-insensitive) and resets after completion.
- `useSecretUnlocks()` (mounted once in `App`): one effect registers `window` `keydown` (feeds the Konami tracker; completion calls `trigger('overdrive')`) and `window` `nunu:core-click` (feeds the click tracker with `Date.now()`; completion calls `trigger('ultron')`). A busy ref prevents overlapping unlocks.
- `trigger(theme)`: `const res = await window.nunu.themes.unlock(theme)`; `useSettingsStore.getState().setLocal(res.settings)`; apply the glitch/fade flash classes; play `ultron` SFX for `ultron` and `unlock` for `overdrive`; when `res.unlockedNow`, push the theme unlock toast with the exact copy from `DESIGN.md` §10 (the separate achievement toast arrives through the `achievements:unlocked` event). Errors push `Could not unlock theme.`.
- `/ultron` client command keeps toggling between `ultron` and `arc` after unlock; when disengaging it also shows the exit toast `Protocol suspended. / Try to form an original thought while I am gone.` from DESIGN §10.

## 15. Theming and FX

- `document.documentElement.dataset.theme = settings.theme`, `.dataset.fx = settings.appearance.fx`, `.dataset.reducedMotion = String(settings.appearance.reducedMotion)` via `useTheme`. `useTheme` also listens to `matchMedia('(prefers-reduced-motion: reduce)')` and sets `data-os-reduced-motion`. CSS treats either reduced flag as reducing effects. Default dataset before settings load: `theme=arc`, `fx=full` (set in `main.tsx` or inline script not allowed by CSP; set in `App` default).
- All colours live as CSS custom properties in `styles/tokens.css`; components never hardcode theme colours except rgba overlays built from variables. Each theme overrides at minimum: `--bg`, `--bg-elevated`, `--panel`, `--panel-strong`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--text-faint`, `--accent`, `--accent-strong`, `--accent-soft`, `--accent-contrast`, `--danger`, `--success`, `--warning`, `--glow`, `--grid`, `--orb-a`, `--orb-b`, `--orb-core`, `--scanline-opacity`.
- FX on/off rules are listed in DESIGN.md §6. Components should key animations off `[data-fx='off']`, `[data-fx='subtle']`, `[data-reduced-motion='true']`, `[data-os-reduced-motion='true']`.

## 16. Known environment notes

- `npm install` may print `install-scripts blocked` warnings for `electron-winstaller`; this is harmless for dev, build, and NSIS/portable packaging. Electron's binary is downloaded on first run.
- The shell environment is Windows PowerShell; scripts in `package.json` must stay cross-platform Node CLI calls (no bash syntax).
- Vitest config file is `vitest.config.mts` (ESM) to avoid Vite's CJS config warning.
- Repository automation is limited to CI and issue/PR templates under `.github/`.

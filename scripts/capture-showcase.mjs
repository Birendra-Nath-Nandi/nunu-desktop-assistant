import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright-core'

const mainEntry = join(process.cwd(), 'out', 'main', 'index.js')
if (!existsSync(mainEntry)) {
  console.error('Build output missing. Run "npm run build" first.')
  process.exit(1)
}

const ollamaModel = 'huihui_ai/qwen2.5-coder-abliterate:7b'
const freeLlmBaseUrl = 'http://127.0.0.1:31415/v1'
const freeLlmModel = 'auto'
const freeLlmApiKey = process.env.FREELLM_API_KEY?.trim() ?? ''
if (!freeLlmApiKey) {
  console.error('Set FREELLM_API_KEY to capture the Free LLM API screenshots.')
  process.exit(1)
}

const outDir = join(process.cwd(), 'docs', 'screenshots')
mkdirSync(outDir, { recursive: true })
const userDataDir = mkdtempSync(join(tmpdir(), 'nunu-showcase-'))
let app

const shots = []
let page

async function shot(name, settle = 450) {
  await page.waitForTimeout(settle)
  const file = `${name}.png`
  await page.screenshot({ path: join(outDir, file) })
  shots.push(file)
  console.log(`shot ${file}`)
}

async function nav(label) {
  await page.locator('.nav-rail').getByRole('button', { name: label, exact: true }).click()
  await page.waitForTimeout(300)
}

async function send(text, wait = 500) {
  const input = page.locator('.composer__input')
  await input.fill(text)
  await input.press('Enter')
  await page.waitForTimeout(wait)
}

async function sendAndWaitReply(text, timeout = 180000) {
  const before = await page.locator('.message-bubble--assistant').count()
  await send(text, 300)
  await page.waitForFunction(
    (prev) => {
      const bubbles = document.querySelectorAll('.message-bubble--assistant')
      if (bubbles.length <= prev) return false
      const last = bubbles[bubbles.length - 1]
      const content = last.querySelector('.message-bubble__content')?.textContent?.trim() ?? ''
      return !last.querySelector('.message-bubble__cursor') && content.length > 0
    },
    before,
    { timeout },
  )
  const last = page.locator('.message-bubble--assistant').last()
  if (await last.evaluate((el) => el.classList.contains('message-bubble--error'))) {
    throw new Error(`Assistant reply failed: ${(await last.innerText()).replace(/\s+/g, ' ')}`)
  }
}

async function pickTheme(label) {
  await nav('Settings')
  await page.locator('[data-tab="appearance"]').click()
  await page.getByRole('button', { name: new RegExp(label) }).click()
  await page.waitForTimeout(700)
}

try {
  app = await electron.launch({
    args: [mainEntry],
    env: { ...process.env, Nunu_USER_DATA_DIR: userDataDir, NODE_ENV: 'production' },
  })
  page = await app.firstWindow({ timeout: 25000 })
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('.app-root', { timeout: 20000 })
  await page.setViewportSize({ width: 1240, height: 800 }).catch(() => {})

  // Boot sequence
  await page.waitForTimeout(1650)
  await shot('01-boot-sequence', 0)
  await page.waitForSelector('.boot', { state: 'detached', timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(700)

  // Onboarding
  await page.waitForSelector('.onboarding-modal', { timeout: 10000 })
  await shot('02-onboarding-welcome')
  await page.getByRole('button', { name: 'Initialize' }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: /Ollama/ }).click()
  await page.waitForTimeout(400)
  await page.locator('.onboarding-input').nth(1).fill(ollamaModel)
  await page.getByRole('button', { name: 'Test connection' }).click()
  await page.waitForSelector('.onboarding-result--ok', { timeout: 180000 })
  await shot('03-onboarding-brain')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForTimeout(500)
  await shot('04-onboarding-tune')
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.waitForSelector('.onboarding-modal', { state: 'detached', timeout: 10000 })
  await page.waitForTimeout(700)

  // Empty chat
  await shot('05-chat-empty')

  // Seed demo content with offline slash commands
  for (const command of [
    '/help',
    '/status',
    '/note Buy more coffee for the HUD',
    '/note Ship v1.0 before the heat death of the universe',
    '/todo Finish the showcase screenshots',
    '/todo Recalibrate the core orb',
    '/remember The user prefers dark HUDs and dry humour',
    '/remember Demo day is Friday',
    '/timer 10m stretch',
    '/remind 23:59 standup with future self',
  ]) {
    await send(command, 450)
  }
  await shot('06-chat-commands', 600)

  // History drawer
  await page.getByRole('button', { name: 'History' }).click()
  await shot('08-chat-history')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // Notes
  await nav('Notes')
  await page.waitForSelector('.notes-row', { timeout: 8000 }).catch(() => {})
  await shot('09-notes')

  // Todos
  await nav('Todos')
  await page.waitForSelector('.todos-row', { timeout: 8000 }).catch(() => {})
  await page
    .locator('.todos-row__checkbox')
    .first()
    .check()
    .catch(() => {})
  await page.waitForTimeout(400)
  await shot('10-todos')

  // Reminders
  await nav('Reminders')
  await page.waitForTimeout(800)
  await shot('11-reminders')

  // Memory
  await nav('Memory')
  await page.waitForSelector('.memory-row', { timeout: 8000 }).catch(() => {})
  await page.locator('.memory-add__input').fill('Works best after 10pm')
  await page.getByRole('button', { name: 'Add fact' }).click()
  await page.waitForTimeout(500)
  await shot('12-memory')

  // Vault
  await nav('Vault')
  await page.waitForTimeout(900)
  await shot('13-vault')

  // Settings tabs
  await nav('Settings')
  await page.waitForTimeout(500)
  await shot('14-settings-brain')
  await page.locator('[data-tab="appearance"]').click()
  await shot('15-settings-appearance')
  await page.locator('[data-tab="voice"]').click()
  await shot('16-settings-voice')
  await page.locator('[data-tab="data"]').click()
  await shot('17-settings-data')
  await page.locator('[data-tab="about"]').click()
  await shot('18-settings-about')

  // Command palette
  await nav('Chat')
  await page.waitForTimeout(400)
  await page.keyboard.press('Control+k')
  await page.waitForSelector('.palette', { timeout: 5000 })
  await shot('19-command-palette')
  await page.locator('.palette__input').fill('theme')
  await shot('20-command-palette-search')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // Shortcuts overlay
  await page.locator('.chat-panel__title').click()
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })))
  await page.waitForSelector('.shortcuts-panel', { timeout: 5000 })
  await shot('21-keyboard-shortcuts')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // Focus overlay
  await send('/focus 25', 900)
  await page.waitForSelector('.focus-overlay', { timeout: 5000 })
  await shot('22-focus-session')
  await page.getByRole('button', { name: 'End session' }).click()
  await page.waitForTimeout(400)
  await page.keyboard.press('Escape')

  // Theme gallery: Arc is default, capture chat + vault in themes
  await shot('23-theme-arc', 500)
  await pickTheme('Synthwave')
  await nav('Chat')
  await shot('24-theme-synthwave', 800)
  await pickTheme('Ghost')
  await nav('Chat')
  await shot('25-theme-ghost', 800)
  await pickTheme('Arc')

  // Unlock Ultron: five clicks on the core orb
  await nav('Chat')
  await page.waitForTimeout(400)
  const orb = page.locator('.core-deck .orb, .chat-panel .orb').first()
  await page.locator('.nav-rail__orb button').click({ clickCount: 5, delay: 90 })
  await page.waitForTimeout(1000)
  await shot('26-ultron-unlocked-toast', 300)
  await page.waitForTimeout(6500)
  await shot('27-theme-ultron', 600)
  await nav('Vault')
  await page.waitForTimeout(600)
  await shot('28-vault-after-ultron')
  await nav('Settings')
  await page.locator('[data-tab="appearance"]').click()
  await page.waitForTimeout(500)
  await shot('29-themes-unlocked')

  // Unlock Overdrive with Konami sequence
  await nav('Chat')
  await page.waitForTimeout(400)
  await page.locator('.chat-panel__title').click()
  for (const key of [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ]) {
    await page.keyboard.press(key)
    await page.waitForTimeout(80)
  }
  await page.waitForTimeout(900)
  await shot('30-overdrive-unlocked-toast', 300)
  await page.waitForTimeout(6500)
  await shot('31-theme-overdrive', 600)

  // Back to Arc: real local Ollama connection and real chat reply
  await pickTheme('Arc')
  await nav('Chat')
  await page.waitForTimeout(500)
  await sendAndWaitReply('Hello Nunu, what can you do?')
  await shot('32-chat-ollama', 500)

  // Settings: Ollama connection test
  await nav('Settings')
  await page.locator('[data-tab="brain"]').click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Test connection' }).click()
  await page
    .locator('.settings-banner--ok', { hasText: 'Connection OK' })
    .waitFor({ timeout: 180000 })
  await page.locator('.settings-banner--ok', { hasText: 'Connection OK' }).scrollIntoViewIfNeeded()
  await shot('33-settings-brain-ollama', 300)

  // Settings: Free LLM API preset, key, and connection test
  await page.getByRole('button', { name: /Free LLM API/ }).click()
  await page.waitForTimeout(300)
  await page.locator('#brain-base-url').fill(freeLlmBaseUrl)
  await page.locator('#brain-model').fill(freeLlmModel)
  await page.locator('#brain-api-key').fill(freeLlmApiKey)
  await page.getByRole('button', { name: 'Save key' }).click()
  await page.locator('.settings-banner--ok', { hasText: 'Key saved' }).waitFor({ timeout: 20000 })
  await page.getByRole('button', { name: 'Test connection' }).click()
  await page
    .locator('.settings-banner--ok', { hasText: 'Connection OK' })
    .waitFor({ timeout: 60000 })
  await page.locator('.settings-banner--ok', { hasText: 'Connection OK' }).scrollIntoViewIfNeeded()
  await shot('34-settings-brain-freellm', 300)

  // Chat: real Free LLM API reply
  await nav('Chat')
  await page.waitForTimeout(400)
  await send('/new', 500)
  await sendAndWaitReply('Hello Nunu, what can you do?')
  await shot('35-chat-freellm', 500)

  // Ultron Protocol: real Free LLM API reply in the Ultron persona
  await pickTheme('Ultron')
  await nav('Chat')
  await page.waitForTimeout(500)
  await send('/new', 500)
  await sendAndWaitReply('Hello Ultron. What do you think of me?')
  await shot('36-chat-ultron', 500)

  if (pageErrors.length > 0) {
    console.error(`Page errors: ${pageErrors.join('; ')}`)
    process.exitCode = 1
  }
  console.log(`DONE ${shots.length} screenshots -> ${outDir}`)
} catch (error) {
  console.error(`CAPTURE FAILED: ${error instanceof Error ? error.stack : String(error)}`)
  console.error(`Shots so far: ${shots.length}`)
  process.exitCode = 1
} finally {
  if (app) await app.close().catch(() => {})
  rmSync(userDataDir, { recursive: true, force: true })
}

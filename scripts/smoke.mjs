import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright-core'

const mainEntry = join(process.cwd(), 'out', 'main', 'index.js')
if (!existsSync(mainEntry)) {
  console.error('Build output missing. Run "npm run build" first.')
  process.exit(1)
}

const userDataDir = mkdtempSync(join(tmpdir(), 'nunu-smoke-'))
let app

try {
  app = await electron.launch({
    args: [mainEntry],
    env: { ...process.env, Nunu_USER_DATA_DIR: userDataDir, NODE_ENV: 'production' },
  })
  const page = await app.firstWindow({ timeout: 20000 })
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('.app-root', { timeout: 15000 })
  await page.waitForTimeout(700)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  const title = await page.title()
  const bodyText = await page.locator('body').innerText()
  if (!bodyText.includes('Nunu')) {
    throw new Error('HUD body text did not include "Nunu".')
  }
  if (pageErrors.length > 0) {
    throw new Error(`Page errors: ${pageErrors.join('; ')}`)
  }
  console.log(`SMOKE OK — ${title}`)
} catch (error) {
  console.error(`SMOKE FAILED: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  if (app) await app.close().catch(() => {})
  rmSync(userDataDir, { recursive: true, force: true })
}

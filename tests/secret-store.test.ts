import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const fsMocks = vi.hoisted(() => ({
  failWrite: false,
}))

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>()
  return {
    ...actual,
    writeFileSync: (...args: Parameters<typeof actual.writeFileSync>) => {
      if (fsMocks.failWrite) throw new Error('disk full')
      return actual.writeFileSync(...args)
    },
  }
})

import {
  createSecretStore,
  type CryptoProvider,
} from '../src/main/services/secret-store'

const tempDirs: string[] = []

function tempFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'nunu-secret-store-'))
  tempDirs.push(dir)
  return join(dir, 'secrets.json')
}

function fakeCrypto(available = true): CryptoProvider {
  return {
    isAvailable: () => available,
    encrypt: (plain) => Buffer.from(plain, 'utf8'),
    decrypt: (cipher) => cipher.toString('utf8'),
  }
}

afterEach(() => {
  fsMocks.failWrite = false
  vi.restoreAllMocks()
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('createSecretStore', () => {
  it('saves encrypted keys and reads them across store instances', () => {
    const filePath = tempFile()
    const first = createSecretStore(filePath, fakeCrypto())

    expect(first.setApiKey('  test-key  ')).toEqual({ saved: true })
    const stored = JSON.parse(readFileSync(filePath, 'utf8')) as { apiKey: string }
    expect(stored.apiKey).toBe(Buffer.from('test-key', 'utf8').toString('base64'))
    expect(readFileSync(filePath, 'utf8')).not.toContain('test-key')
    expect(first.getApiKey()).toBe('test-key')
    expect(first.hasApiKey()).toBe(true)

    const second = createSecretStore(filePath, fakeCrypto())
    expect(second.getApiKey()).toBe('test-key')
    expect(second.hasApiKey()).toBe(true)
  })

  it('clears keys from memory and disk', () => {
    const filePath = tempFile()
    const store = createSecretStore(filePath, fakeCrypto())
    store.setApiKey('test-key')

    store.clearApiKey()

    expect(store.getApiKey()).toBeNull()
    expect(store.hasApiKey()).toBe(false)
    expect(existsSync(filePath)).toBe(false)
  })

  it('keeps a memory-only fallback when encryption is unavailable', () => {
    const filePath = tempFile()
    const store = createSecretStore(filePath, fakeCrypto(false))

    expect(store.setApiKey('test-key')).toEqual({
      saved: false,
      reason: 'encryption-unavailable',
    })
    expect(store.getApiKey()).toBe('test-key')
    expect(existsSync(filePath)).toBe(false)
  })

  it('reports write failures without saving to memory', () => {
    const filePath = tempFile()
    const store = createSecretStore(filePath, fakeCrypto())
    fsMocks.failWrite = true

    expect(store.setApiKey('test-key')).toEqual({ saved: false, reason: 'write-failed' })
    expect(store.getApiKey()).toBeNull()
    expect(existsSync(filePath)).toBe(false)
  })

  it('returns null for a corrupt file', () => {
    const filePath = tempFile()
    writeFileSync(filePath, '{broken', 'utf8')

    const store = createSecretStore(filePath, fakeCrypto())
    expect(store.getApiKey()).toBeNull()
    expect(store.hasApiKey()).toBe(false)
  })

  it('clears the key when an empty value is supplied', () => {
    const filePath = tempFile()
    const store = createSecretStore(filePath, fakeCrypto())
    store.setApiKey('test-key')

    expect(store.setApiKey('')).toEqual({ saved: true })
    expect(store.getApiKey()).toBeNull()
    expect(existsSync(filePath)).toBe(false)
  })
})

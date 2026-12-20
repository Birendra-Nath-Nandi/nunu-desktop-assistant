import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const MAX_KEY_LENGTH = 4096

export interface CryptoProvider {
  isAvailable(): boolean
  encrypt(plain: string): Buffer
  decrypt(cipher: Buffer): string
}

export interface SecretStore {
  setApiKey(key: string): { saved: boolean; reason?: 'encryption-unavailable' | 'write-failed' }
  getApiKey(): string | null
  hasApiKey(): boolean
  clearApiKey(): void
}

function readStoredCiphertext(filePath: string): Buffer | null {
  try {
    const raw = readFileSync(filePath, 'utf8')
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || !('apiKey' in parsed)) return null
    const apiKey = (parsed as { apiKey: unknown }).apiKey
    if (typeof apiKey !== 'string' || apiKey.length === 0) return null
    return Buffer.from(apiKey, 'base64')
  } catch {
    return null
  }
}

export function createSecretStore(filePath: string, crypto: CryptoProvider): SecretStore {
  let memoryKey: string | null = null

  function readFromFile(): string | null {
    const cipher = readStoredCiphertext(filePath)
    if (!cipher) return null
    try {
      return crypto.decrypt(cipher)
    } catch {
      return null
    }
  }

  function setApiKey(key: string): { saved: boolean; reason?: 'encryption-unavailable' | 'write-failed' } {
    const trimmed = key.trim().slice(0, MAX_KEY_LENGTH)
    if (trimmed.length === 0) {
      clearApiKey()
      return { saved: true }
    }

    if (!crypto.isAvailable()) {
      memoryKey = trimmed
      return { saved: false, reason: 'encryption-unavailable' }
    }

    try {
      const encrypted = crypto.encrypt(trimmed)
      const payload = JSON.stringify({ apiKey: encrypted.toString('base64') })
      mkdirSync(dirname(filePath), { recursive: true })
      const tmpPath = `${filePath}.tmp`
      writeFileSync(tmpPath, payload)
      renameSync(tmpPath, filePath)
    } catch {
      return { saved: false, reason: 'write-failed' }
    }

    memoryKey = null
    return { saved: true }
  }

  function getApiKey(): string | null {
    return memoryKey ?? readFromFile()
  }

  function hasApiKey(): boolean {
    return getApiKey() !== null
  }

  function clearApiKey(): void {
    memoryKey = null
    try {
      rmSync(filePath, { force: true })
    } catch {
      // Missing or unreadable secret files are already cleared.
    }
  }

  return { setApiKey, getApiKey, hasApiKey, clearApiKey }
}

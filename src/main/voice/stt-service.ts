import type { TranscribeResult } from '@shared/chat'
import type { Settings } from '@shared/settings'

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024

export async function transcribeAudio(input: {
  settings: Settings
  apiKey: string | null
  bytes: ArrayBuffer
  mimeType: string
  fetchFn?: typeof fetch
}): Promise<TranscribeResult> {
  if (input.bytes.byteLength === 0) {
    return { ok: false, error: 'No audio was recorded.' }
  }
  if (input.bytes.byteLength > MAX_AUDIO_BYTES) {
    return { ok: false, error: 'Recording is too large (max 10 MB).' }
  }
  if (!input.settings.transcription.enabled) {
    return { ok: false, error: 'Transcription is not configured.' }
  }

  const base =
    input.settings.transcription.baseUrl.trim() || input.settings.provider.baseUrl.trim()
  const model = input.settings.transcription.model.trim()
  if (base.length === 0 || model.length === 0) {
    return { ok: false, error: 'Transcription is not configured.' }
  }

  try {
    const parsed = new URL(base)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Transcription endpoint is invalid.' }
    }
  } catch {
    return { ok: false, error: 'Transcription endpoint is invalid.' }
  }

  const url = base.replace(/\/+$/, '') + '/audio/transcriptions'
  const form = new FormData()
  form.append('model', model)
  form.append(
    'file',
    new Blob([input.bytes], { type: input.mimeType || 'audio/webm' }),
    'speech.webm',
  )

  const headers: Record<string, string> = {}
  const key = input.apiKey?.trim() ?? ''
  if (key.length > 0) {
    headers.Authorization = `Bearer ${key}`
  }

  let res: Response
  try {
    res = await (input.fetchFn ?? fetch)(url, {
      method: 'POST',
      headers,
      body: form,
    })
  } catch {
    return {
      ok: false,
      error: 'Could not reach the transcription service. Check your connection and settings.',
    }
  }

  if (!res.ok) {
    return { ok: false, error: `Transcription failed (HTTP ${res.status}).` }
  }

  let data: unknown
  try {
    data = await res.json()
  } catch {
    return { ok: false, error: 'Transcription response was not understood.' }
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    !('text' in data) ||
    typeof data.text !== 'string'
  ) {
    return { ok: false, error: 'Transcription response was not understood.' }
  }

  return { ok: true, text: data.text.trim() }
}

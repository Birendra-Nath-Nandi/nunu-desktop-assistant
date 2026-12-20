import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '@shared/settings'
import { transcribeAudio } from '../src/main/voice/stt-service'

function settingsWith(
  patch: {
    enabled?: boolean
    transcriptionBaseUrl?: string
    providerBaseUrl?: string
    model?: string
  } = {},
): Settings {
  const base = structuredClone(DEFAULT_SETTINGS)
  return {
    ...base,
    transcription: {
      enabled: patch.enabled ?? true,
      baseUrl: patch.transcriptionBaseUrl ?? 'https://stt.example/v1',
      model: patch.model ?? 'whisper-1',
    },
    provider: {
      ...base.provider,
      baseUrl: patch.providerBaseUrl ?? 'https://api.example/v1',
    },
  }
}

function okResponse(json: unknown = { text: ' hello world ' }): Response {
  return new Response(JSON.stringify(json), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

interface RecordedCall {
  url: string
  init: RequestInit | undefined
}

function recordingFetch(response: Response) {
  const calls: RecordedCall[] = []
  const fetchFn: typeof fetch = async (input, init) => {
    calls.push({ url: typeof input === 'string' ? input : input.toString(), init })
    return response
  }
  return { calls, fetchFn }
}

const audioBytes = (): ArrayBuffer => new Uint8Array([1, 2, 3, 4]).buffer

describe('transcribeAudio', () => {
  it('posts multipart audio to the transcriptions endpoint and trims the text', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse())
    const result = await transcribeAudio({
      settings: settingsWith({ transcriptionBaseUrl: 'https://stt.example/v1/' }),
      apiKey: 'test-key',
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })

    expect(result).toEqual({ ok: true, text: 'hello world' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('https://stt.example/v1/audio/transcriptions')

    const init = calls[0]?.init
    expect(init?.method).toBe('POST')
    const headers = new Headers(init?.headers)
    expect(headers.get('Authorization')).toBe('Bearer test-key')

    const body = init?.body
    expect(body).toBeInstanceOf(FormData)
    const form = body as FormData
    expect(form.get('model')).toBe('whisper-1')
    const file = form.get('file')
    expect(file).not.toBeNull()
    expect(typeof file).not.toBe('string')
    if (file && typeof file !== 'string') {
      expect(file.name).toBe('speech.webm')
      expect(file.type).toBe('audio/webm')
    }
  })

  it('omits the Authorization header without a non-empty key', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse({ text: 'ok' }))
    const result = await transcribeAudio({
      settings: settingsWith(),
      apiKey: '   ',
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })

    expect(result).toEqual({ ok: true, text: 'ok' })
    expect(new Headers(calls[0]?.init?.headers).get('Authorization')).toBeNull()
  })

  it('falls back to the provider base URL when the transcription base is blank', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse({ text: 'fallback' }))
    const result = await transcribeAudio({
      settings: settingsWith({
        transcriptionBaseUrl: '   ',
        providerBaseUrl: 'https://api.example/v1/',
      }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })

    expect(result).toEqual({ ok: true, text: 'fallback' })
    expect(calls[0]?.url).toBe('https://api.example/v1/audio/transcriptions')
  })

  it('uses audio/webm as the default mime type', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse({ text: 'ok' }))
    await transcribeAudio({
      settings: settingsWith(),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: '',
      fetchFn,
    })

    const form = calls[0]?.init?.body as FormData
    const file = form.get('file')
    expect(file && typeof file !== 'string' ? file.type : null).toBe('audio/webm')
  })

  it('rejects empty and oversized audio before fetching', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse())

    const empty = await transcribeAudio({
      settings: settingsWith(),
      apiKey: null,
      bytes: new ArrayBuffer(0),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(empty).toEqual({ ok: false, error: 'No audio was recorded.' })

    const oversized = await transcribeAudio({
      settings: settingsWith(),
      apiKey: null,
      bytes: new ArrayBuffer(10 * 1024 * 1024 + 1),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(oversized).toEqual({ ok: false, error: 'Recording is too large (max 10 MB).' })
    expect(calls).toHaveLength(0)
  })

  it('rejects disabled or incomplete transcription configuration before fetching', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse())

    const disabled = await transcribeAudio({
      settings: settingsWith({ enabled: false }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(disabled).toEqual({ ok: false, error: 'Transcription is not configured.' })

    const missingModel = await transcribeAudio({
      settings: settingsWith({ model: '   ' }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(missingModel).toEqual({ ok: false, error: 'Transcription is not configured.' })

    const missingBase = await transcribeAudio({
      settings: settingsWith({ transcriptionBaseUrl: '', providerBaseUrl: '   ' }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(missingBase).toEqual({ ok: false, error: 'Transcription is not configured.' })
    expect(calls).toHaveLength(0)
  })

  it('rejects malformed or non-http(s) endpoints before fetching', async () => {
    const { calls, fetchFn } = recordingFetch(okResponse())

    const malformed = await transcribeAudio({
      settings: settingsWith({ transcriptionBaseUrl: 'not a url' }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(malformed).toEqual({ ok: false, error: 'Transcription endpoint is invalid.' })

    const nonHttp = await transcribeAudio({
      settings: settingsWith({ transcriptionBaseUrl: 'ftp://stt.example/v1' }),
      apiKey: null,
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn,
    })
    expect(nonHttp).toEqual({ ok: false, error: 'Transcription endpoint is invalid.' })
    expect(calls).toHaveLength(0)
  })

  it('returns friendly HTTP errors for 401 and 500', async () => {
    const unauthorized = recordingFetch(new Response('', { status: 401 }))
    expect(
      await transcribeAudio({
        settings: settingsWith(),
        apiKey: 'test-key',
        bytes: audioBytes(),
        mimeType: 'audio/webm',
        fetchFn: unauthorized.fetchFn,
      }),
    ).toEqual({ ok: false, error: 'Transcription failed (HTTP 401).' })

    const serverError = recordingFetch(new Response('', { status: 500 }))
    expect(
      await transcribeAudio({
        settings: settingsWith(),
        apiKey: 'test-key',
        bytes: audioBytes(),
        mimeType: 'audio/webm',
        fetchFn: serverError.fetchFn,
      }),
    ).toEqual({ ok: false, error: 'Transcription failed (HTTP 500).' })
  })

  it('returns a friendly error when fetch rejects', async () => {
    const rejectingFetch: typeof fetch = async () => {
      throw new Error('network down')
    }
    const result = await transcribeAudio({
      settings: settingsWith(),
      apiKey: 'test-key',
      bytes: audioBytes(),
      mimeType: 'audio/webm',
      fetchFn: rejectingFetch,
    })
    expect(result).toEqual({
      ok: false,
      error: 'Could not reach the transcription service. Check your connection and settings.',
    })
  })

  it('reports non-JSON and malformed response bodies', async () => {
    const nonJson = recordingFetch(
      new Response('<html>oops</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    )
    expect(
      await transcribeAudio({
        settings: settingsWith(),
        apiKey: null,
        bytes: audioBytes(),
        mimeType: 'audio/webm',
        fetchFn: nonJson.fetchFn,
      }),
    ).toEqual({ ok: false, error: 'Transcription response was not understood.' })

    const wrongShape = recordingFetch(okResponse({ text: 123 }))
    expect(
      await transcribeAudio({
        settings: settingsWith(),
        apiKey: null,
        bytes: audioBytes(),
        mimeType: 'audio/webm',
        fetchFn: wrongShape.fetchFn,
      }),
    ).toEqual({ ok: false, error: 'Transcription response was not understood.' })
  })
})

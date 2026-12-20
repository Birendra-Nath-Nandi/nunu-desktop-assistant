import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '@shared/settings'
import { createVoiceController } from '../src/main/voice/voice-ipc'

function settingsWith(theme: Settings['theme'], ttsRate = 0): Settings {
  const base = structuredClone(DEFAULT_SETTINGS)
  return {
    ...base,
    theme,
    voice: { ...base.voice, ttsRate },
  }
}

function createFakeTts() {
  const spoken: Array<{ text: string; rate: number }> = []
  let stopCalls = 0
  const tts = {
    speak: (text: string, rate: number) => {
      spoken.push({ text, rate })
    },
    stop: () => {
      stopCalls += 1
    },
  }
  return {
    tts,
    spoken,
    stopCalls: () => stopCalls,
  }
}

describe('createVoiceController', () => {
  it('speaks trimmed text with the effective rate and lowers it by one in ultron', () => {
    const fake = createFakeTts()
    let settings = settingsWith('arc', 1)
    const controller = createVoiceController({
      tts: fake.tts,
      getSettings: () => settings,
      getApiKey: () => null,
    })

    controller.speak('  Hello sir  ')
    expect(fake.spoken).toEqual([{ text: 'Hello sir', rate: 1 }])

    settings = settingsWith('ultron', 0)
    controller.speak('Good evening')
    expect(fake.spoken[1]).toEqual({ text: 'Good evening', rate: -1 })

    settings = settingsWith('ultron', -2)
    controller.speak('Clamped')
    expect(fake.spoken[2]).toEqual({ text: 'Clamped', rate: -2 })
  })

  it('ignores blank and non-string text', () => {
    const fake = createFakeTts()
    const controller = createVoiceController({
      tts: fake.tts,
      getSettings: () => settingsWith('arc'),
      getApiKey: () => null,
    })

    controller.speak('')
    controller.speak('   \n\t ')
    controller.speak(42)
    controller.speak(null)
    controller.speak(undefined)
    controller.speak({ text: 'hello' })

    expect(fake.spoken).toHaveLength(0)
  })

  it('delegates stop to the TTS service', () => {
    const fake = createFakeTts()
    const controller = createVoiceController({
      tts: fake.tts,
      getSettings: () => settingsWith('arc'),
      getApiKey: () => null,
    })

    controller.stop()
    expect(fake.stopCalls()).toBe(1)
  })

  it('delegates transcription with API key and default mime type', async () => {
    const fake = createFakeTts()
    const settings = settingsWith('arc')
    const calls: Array<{
      settings: Settings
      apiKey: string | null
      bytes: ArrayBuffer
      mimeType: string
    }> = []
    const controller = createVoiceController({
      tts: fake.tts,
      transcribe: async (input) => {
        calls.push({
          settings: input.settings,
          apiKey: input.apiKey,
          bytes: input.bytes,
          mimeType: input.mimeType,
        })
        return { ok: true, text: 'hello' }
      },
      getSettings: () => settings,
      getApiKey: () => 'test-key',
    })

    const bytes = new Uint8Array([1, 2, 3]).buffer
    const result = await controller.transcribe(bytes, '')

    expect(result).toEqual({ ok: true, text: 'hello' })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.settings).toBe(settings)
    expect(calls[0]?.apiKey).toBe('test-key')
    expect(calls[0]?.bytes).toBe(bytes)
    expect(calls[0]?.mimeType).toBe('audio/webm')
  })

  it('accepts a Uint8Array view and copies its exact slice', async () => {
    const fake = createFakeTts()
    const received: Array<{ bytes: ArrayBuffer; mimeType: string }> = []
    const controller = createVoiceController({
      tts: fake.tts,
      transcribe: async (input) => {
        received.push({ bytes: input.bytes, mimeType: input.mimeType })
        return { ok: true, text: 'view' }
      },
      getSettings: () => settingsWith('arc'),
      getApiKey: () => null,
    })

    const view = new Uint8Array([9, 8, 7, 6]).subarray(1, 3)
    const result = await controller.transcribe(view, 'audio/wav')

    expect(result).toEqual({ ok: true, text: 'view' })
    expect(received).toHaveLength(1)
    const bytes = received[0]?.bytes
    expect(bytes).toBeInstanceOf(ArrayBuffer)
    expect(Array.from(new Uint8Array(bytes as ArrayBuffer))).toEqual([8, 7])
    expect(received[0]?.mimeType).toBe('audio/wav')
  })

  it('rejects non-binary input with Invalid audio data.', async () => {
    const fake = createFakeTts()
    let transcribeCalls = 0
    const controller = createVoiceController({
      tts: fake.tts,
      transcribe: async () => {
        transcribeCalls += 1
        return { ok: true, text: 'unexpected' }
      },
      getSettings: () => settingsWith('arc'),
      getApiKey: () => null,
    })

    for (const invalid of ['abc', 123, null, undefined, {}, [1, 2, 3]]) {
      expect(await controller.transcribe(invalid, 'audio/webm')).toEqual({
        ok: false,
        error: 'Invalid audio data.',
      })
    }
    expect(transcribeCalls).toBe(0)
  })

  it('converts a thrown transcription rejection into a friendly error', async () => {
    const fake = createFakeTts()
    const controller = createVoiceController({
      tts: fake.tts,
      transcribe: async () => {
        throw new Error('provider exploded with secret-key')
      },
      getSettings: () => settingsWith('arc'),
      getApiKey: () => 'test-key',
    })

    const result = await controller.transcribe(new Uint8Array([1, 2]).buffer, 'audio/webm')
    expect(result).toEqual({ ok: false, error: 'Transcription failed. Please try again.' })
  })
})

import { ipcMain } from 'electron'
import { IPC } from '@shared/api'
import type { TranscribeResult } from '@shared/chat'
import type { Settings } from '@shared/settings'
import { transcribeAudio } from './stt-service'
import { effectiveTtsRate } from './tts-service'

function toArrayBuffer(bytes: unknown): ArrayBuffer | null {
  if (bytes instanceof ArrayBuffer) return bytes
  if (ArrayBuffer.isView(bytes)) {
    const slice = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    if (slice instanceof ArrayBuffer) return slice
    return new Uint8Array(slice).slice().buffer
  }
  return null
}

export function createVoiceController(deps: {
  tts: { speak(text: string, rate: number): void; stop(): void }
  transcribe?: typeof transcribeAudio
  getSettings: () => Settings
  getApiKey: () => string | null
}) {
  function speak(text: unknown): void {
    if (typeof text !== 'string') return
    const trimmed = text.trim()
    if (trimmed.length === 0) return
    try {
      deps.tts.speak(trimmed, effectiveTtsRate(deps.getSettings()))
    } catch {
      // TTS is best-effort.
    }
  }

  function stop(): void {
    try {
      deps.tts.stop()
    } catch {
      // TTS is best-effort.
    }
  }

  async function transcribe(bytes: unknown, mimeType: unknown): Promise<TranscribeResult> {
    const buffer = toArrayBuffer(bytes)
    if (!buffer) {
      return { ok: false, error: 'Invalid audio data.' }
    }
    const resolvedMimeType =
      typeof mimeType === 'string' && mimeType.length > 0 ? mimeType : 'audio/webm'
    try {
      const runTranscribe = deps.transcribe ?? transcribeAudio
      return await runTranscribe({
        settings: deps.getSettings(),
        apiKey: deps.getApiKey(),
        bytes: buffer,
        mimeType: resolvedMimeType,
      })
    } catch {
      return { ok: false, error: 'Transcription failed. Please try again.' }
    }
  }

  return { speak, stop, transcribe }
}

export function registerVoiceIpc({
  controller,
}: {
  controller: ReturnType<typeof createVoiceController>
}): void {
  ipcMain.handle(IPC.VOICE_SPEAK, (_event, text: unknown) => {
    controller.speak(text)
  })

  ipcMain.handle(IPC.VOICE_STOP, () => {
    controller.stop()
  })

  ipcMain.handle(IPC.VOICE_TRANSCRIBE, (_event, bytes: unknown, mimeType: unknown) =>
    controller.transcribe(bytes, mimeType),
  )
}

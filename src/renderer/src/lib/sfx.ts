export type SfxId =
  | 'boot'
  | 'open'
  | 'send'
  | 'success'
  | 'error'
  | 'unlock'
  | 'ultron'
  | 'focus'

export interface SfxNote {
  freq: number
  startMs: number
  durationMs: number
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth'
  gain: number
  lowpassHz?: number
}

export const SFX_SEQUENCES: Record<SfxId, readonly SfxNote[]> = {
  boot: [
    { freq: 220, startMs: 0, durationMs: 225, wave: 'sine', gain: 0.12 },
    { freq: 440, startMs: 225, durationMs: 225, wave: 'sine', gain: 0.12 },
  ],
  open: [
    { freq: 660, startMs: 0, durationMs: 80, wave: 'sine', gain: 0.08 },
    { freq: 880, startMs: 80, durationMs: 60, wave: 'sine', gain: 0.08 },
  ],
  send: [{ freq: 520, startMs: 0, durationMs: 60, wave: 'triangle', gain: 0.07 }],
  success: [
    { freq: 660, startMs: 0, durationMs: 70, wave: 'sine', gain: 0.09 },
    { freq: 880, startMs: 70, durationMs: 70, wave: 'sine', gain: 0.09 },
    { freq: 1046, startMs: 140, durationMs: 70, wave: 'sine', gain: 0.09 },
  ],
  error: [{ freq: 180, startMs: 0, durationMs: 160, wave: 'square', gain: 0.06 }],
  unlock: [
    { freq: 523, startMs: 0, durationMs: 80, wave: 'sine', gain: 0.1 },
    { freq: 659, startMs: 80, durationMs: 80, wave: 'sine', gain: 0.1 },
    { freq: 784, startMs: 160, durationMs: 80, wave: 'sine', gain: 0.1 },
    { freq: 1046, startMs: 240, durationMs: 80, wave: 'sine', gain: 0.1 },
  ],
  ultron: [
    { freq: 110, startMs: 0, durationMs: 500, wave: 'sawtooth', gain: 0.08, lowpassHz: 600 },
    { freq: 82, startMs: 500, durationMs: 700, wave: 'sawtooth', gain: 0.08, lowpassHz: 600 },
  ],
  focus: [
    { freq: 784, startMs: 0, durationMs: 160, wave: 'sine', gain: 0.1 },
    { freq: 1046, startMs: 160, durationMs: 160, wave: 'sine', gain: 0.1 },
  ],
}

interface SfxAudioParam {
  value: number
  setValueAtTime(value: number, startTime: number): unknown
  linearRampToValueAtTime(value: number, endTime: number): unknown
  exponentialRampToValueAtTime(value: number, endTime: number): unknown
}

interface SfxAudioNode {
  connect(destination: SfxAudioNode): unknown
}

interface SfxGainNode extends SfxAudioNode {
  gain: SfxAudioParam
}

interface SfxOscillatorNode extends SfxAudioNode {
  type: SfxNote['wave']
  frequency: SfxAudioParam
  start(when?: number): void
  stop(when?: number): void
}

interface SfxBiquadFilterNode extends SfxAudioNode {
  type: string
  frequency: SfxAudioParam
}

interface SfxAudioContext {
  currentTime: number
  state: string
  destination: SfxAudioNode
  createGain(): SfxGainNode
  createOscillator(): SfxOscillatorNode
  createBiquadFilter(): SfxBiquadFilterNode
  resume(): Promise<void>
}

type SfxAudioContextConstructor = new () => SfxAudioContext

interface SfxRuntime {
  window?: unknown
  AudioContext?: SfxAudioContextConstructor
}

const config = { enabled: true, volume: 0.5 }
let ctx: SfxAudioContext | null = null
let master: SfxGainNode | null = null

export function configureSfx(next: { enabled: boolean; volume: number }): void {
  config.enabled = Boolean(next.enabled)
  config.volume = Number.isFinite(next.volume) ? Math.min(1, Math.max(0, next.volume)) : 0.5
  if (master) {
    master.gain.value = config.volume
  }
}

export function playSfx(id: SfxId): void {
  if (!config.enabled) return

  const runtime = globalThis as unknown as SfxRuntime
  if (typeof runtime.window === 'undefined') return

  const AudioContextConstructor = runtime.AudioContext
  if (typeof AudioContextConstructor === 'undefined') return

  const sequence = SFX_SEQUENCES[id]
  if (!sequence) return

  try {
    let audioContext = ctx
    let masterGain = master
    if (!audioContext || !masterGain) {
      audioContext = new AudioContextConstructor()
      masterGain = audioContext.createGain()
      masterGain.gain.value = config.volume
      masterGain.connect(audioContext.destination)
      ctx = audioContext
      master = masterGain
    }

    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => {})
    }
    masterGain.gain.value = config.volume

    for (const note of sequence) {
      const osc = audioContext.createOscillator()
      osc.type = note.wave
      osc.frequency.value = note.freq

      const gain = audioContext.createGain()
      const start = audioContext.currentTime + note.startMs / 1000
      const end = start + note.durationMs / 1000
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(note.gain, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)

      if (note.lowpassHz !== undefined) {
        const filter = audioContext.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = note.lowpassHz
        osc.connect(filter)
        filter.connect(gain)
      } else {
        osc.connect(gain)
      }

      gain.connect(masterGain)
      osc.start(start)
      osc.stop(end)
    }
  } catch {
    // Audio is best-effort and must never throw to callers.
  }
}

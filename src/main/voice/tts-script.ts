export const TTS_SCRIPT =
  'Add-Type -AssemblyName System.Speech; $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer; $rate = 0; if ($env:Nunu_TTS_RATE) { $parsed = 0; if ([int]::TryParse($env:Nunu_TTS_RATE, [ref]$parsed)) { $rate = [Math]::Max(-10, [Math]::Min(10, $parsed)) } }; $synth.Rate = $rate; $text = [Console]::In.ReadToEnd(); if ($text) { $synth.Speak($text) }; $synth.Dispose()'

export function buildTtsArgs(): string[] {
  return ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', TTS_SCRIPT]
}

export function clampTtsRate(rate: number): number {
  if (!Number.isFinite(rate)) return 0
  const clamped = Math.max(-2, Math.min(2, Math.round(rate)))
  return clamped === 0 ? 0 : clamped
}

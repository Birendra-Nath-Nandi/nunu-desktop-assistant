export const IDLE_TIMEOUT_MS = 120_000

export interface StandbyGate {
  visible: boolean
  streaming: boolean
  overlayOpen: boolean
  onboardingOpen: boolean
  compact: boolean
}

export function canShowStandby(gate: StandbyGate): boolean {
  return (
    gate.visible &&
    !gate.streaming &&
    !gate.overlayOpen &&
    !gate.onboardingOpen &&
    !gate.compact
  )
}

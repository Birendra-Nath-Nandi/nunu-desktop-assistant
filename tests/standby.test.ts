import { describe, expect, it } from 'vitest'
import { canShowStandby, type StandbyGate } from '../src/renderer/src/lib/standby'

const OPEN_GATE: StandbyGate = {
  visible: true,
  streaming: false,
  overlayOpen: false,
  onboardingOpen: false,
  compact: false,
}

describe('canShowStandby', () => {
  it('returns true only when visible and all blocking flags are false', () => {
    expect(canShowStandby(OPEN_GATE)).toBe(true)
  })

  it('returns false when the window is not visible', () => {
    expect(canShowStandby({ ...OPEN_GATE, visible: false })).toBe(false)
  })

  it('returns false for each single blocking flag', () => {
    expect(canShowStandby({ ...OPEN_GATE, streaming: true })).toBe(false)
    expect(canShowStandby({ ...OPEN_GATE, overlayOpen: true })).toBe(false)
    expect(canShowStandby({ ...OPEN_GATE, onboardingOpen: true })).toBe(false)
    expect(canShowStandby({ ...OPEN_GATE, compact: true })).toBe(false)
  })
})

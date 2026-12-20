import { describe, expect, it } from 'vitest'
import { collectSystemStatus, formatSystemStatus } from '../src/main/services/system-info'
import type { SystemStatus } from '../src/main/services/system-info'

describe('system info', () => {
  it('formats a status payload exactly', () => {
    const status: SystemStatus = {
      appVersion: '0.1.0',
      platform: 'win32',
      arch: 'x64',
      cpuModel: 'Test CPU',
      cpuCount: 4,
      totalMemMb: 16000,
      freeMemMb: 8000,
      uptimeSec: 3661,
    }

    expect(formatSystemStatus(status)).toBe(
      'Nunu v0.1.0\nOS: win32 x64\nCPU: Test CPU (4 cores)\nMemory: 8000 MB free / 16000 MB total\nUptime: 1h 1m',
    )
  })

  it('collects non-empty, positive, typed status values', () => {
    const status = collectSystemStatus('0.1.0')

    expect(status.appVersion).toBe('0.1.0')
    expect(status.platform.length).toBeGreaterThan(0)
    expect(status.arch.length).toBeGreaterThan(0)
    expect(status.cpuModel.length).toBeGreaterThan(0)
    expect(status.cpuCount).toBeGreaterThan(0)
    expect(status.totalMemMb).toBeGreaterThan(0)
    expect(status.freeMemMb).toBeGreaterThanOrEqual(0)
    expect(status.uptimeSec).toBeGreaterThanOrEqual(0)
  })

  it('falls back to the default app version', () => {
    expect(collectSystemStatus().appVersion).toBe('0.0.0')
  })
})

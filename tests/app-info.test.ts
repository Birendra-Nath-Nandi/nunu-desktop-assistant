import { describe, expect, it } from 'vitest'
import { createAppInfo } from '@shared/app-meta'

describe('createAppInfo', () => {
  it('builds the public app info payload', () => {
    expect(
      createAppInfo({
        version: '1.2.3',
        platform: 'win32',
        electron: '45.0.0',
        node: '24.0.0'
      })
    ).toEqual({
      name: 'NUNU',
      tagline: 'Your desktop, allegedly commanded.',
      version: '1.2.3',
      platform: 'win32',
      electron: '45.0.0',
      node: '24.0.0'
    })
  })

  it('falls back when the version is empty', () => {
    const info = createAppInfo({
      version: '',
      platform: 'win32',
      electron: '45.0.0',
      node: '24.0.0'
    })
    expect(info.version).toBe('0.0.0')
  })
})

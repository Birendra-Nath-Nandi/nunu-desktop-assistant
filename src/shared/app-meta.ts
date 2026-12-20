export const APP_NAME = 'NUNU'
export const APP_TAGLINE = 'Your desktop, allegedly commanded.'
export const APP_VERSION_FALLBACK = '0.0.0'

export interface AppInfo {
  name: string
  tagline: string
  version: string
  platform: string
  electron: string
  node: string
}

export interface AppVersionInput {
  version: string
  platform: string
  electron: string
  node: string
}

export function createAppInfo(input: AppVersionInput): AppInfo {
  return {
    name: APP_NAME,
    tagline: APP_TAGLINE,
    version: input.version || APP_VERSION_FALLBACK,
    platform: input.platform,
    electron: input.electron,
    node: input.node
  }
}

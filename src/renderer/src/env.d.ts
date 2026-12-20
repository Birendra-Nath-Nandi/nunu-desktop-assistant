/// <reference types="vite/client" />
import type { NunuApi } from '@shared/api'

declare global {
  interface Window {
    nunu: NunuApi
  }
}

export {}

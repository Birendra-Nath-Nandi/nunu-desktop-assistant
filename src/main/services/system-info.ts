import { cpus, freemem, platform, totalmem, uptime } from 'node:os'

export interface SystemStatus {
  appVersion: string
  platform: string
  arch: string
  cpuModel: string
  cpuCount: number
  totalMemMb: number
  freeMemMb: number
  uptimeSec: number
}

export function collectSystemStatus(appVersion?: string): SystemStatus {
  const cpuList = cpus()
  const firstCpu = cpuList[0]

  return {
    appVersion: appVersion || '0.0.0',
    platform: platform(),
    arch: process.arch,
    cpuModel: firstCpu?.model ?? 'unknown',
    cpuCount: cpuList.length,
    totalMemMb: Math.round(totalmem() / (1024 * 1024)),
    freeMemMb: Math.round(freemem() / (1024 * 1024)),
    uptimeSec: Math.round(uptime()),
  }
}

export function formatSystemStatus(status: SystemStatus): string {
  return [
    `Nunu v${status.appVersion}`,
    `OS: ${status.platform} ${status.arch}`,
    `CPU: ${status.cpuModel} (${status.cpuCount} cores)`,
    `Memory: ${status.freeMemMb} MB free / ${status.totalMemMb} MB total`,
    `Uptime: ${Math.floor(status.uptimeSec / 3600)}h ${Math.floor((status.uptimeSec % 3600) / 60)}m`,
  ].join('\n')
}

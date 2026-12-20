import { ipcMain } from 'electron'
import { IPC } from '@shared/api'
import type { ActionBroker } from '../actions/action-broker'
import { isObject } from '../util/guards'

function parseDecision(value: unknown): { actionId: string; approved: boolean } | null {
  if (!isObject(value)) return null
  const { actionId, approved } = value
  if (typeof actionId !== 'string' || actionId.length < 1 || actionId.length > 100) return null
  if (typeof approved !== 'boolean') return null
  return { actionId, approved }
}

export function registerActionsIpc({ broker }: { broker: ActionBroker }): void {
  ipcMain.handle(IPC.ACTIONS_RESPOND, (_event, decision: unknown): undefined => {
    const parsed = parseDecision(decision)
    if (parsed === null) return undefined
    try {
      broker.respond(parsed)
    } catch {
      return undefined
    }
    return undefined
  })
}

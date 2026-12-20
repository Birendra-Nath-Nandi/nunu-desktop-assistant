import type { ActionDecision, ActionProposal } from '@shared/chat'
import type { NunuDb } from '../db/database'
import { addAuditEntry } from '../services/audit-repo'
import type { ToolDefinition } from './registry'

export interface ActionBrokerDeps {
  db: NunuDb
  emitProposal: (proposal: ActionProposal) => void
  now?: () => number
  timeoutMs?: number
  setTimeoutFn?: (fn: () => void, ms: number) => unknown
  clearTimeoutFn?: (handle: unknown) => void
}

export interface ActionAuditEntry {
  tool: string
  argsSummary: string
  decision: 'auto' | 'approved' | 'denied' | 'timeout'
  outcome: string
}

export interface ActionRequestResult {
  actionId: string
  decision: 'approved' | 'denied' | 'timeout'
}

export interface ActionBroker {
  request(input: {
    streamId: string
    tool: ToolDefinition
    args: unknown
  }): Promise<ActionRequestResult>
  respond(decision: ActionDecision): boolean
  cancelStream(streamId: string): void
  cancelAll(): void
  recordAudit(entry: ActionAuditEntry): void
  hasPending(): boolean
}

const DEFAULT_TIMEOUT_MS = 120_000

interface PendingAction {
  actionId: string
  streamId: string
  resolve: (result: ActionRequestResult) => void
  timer: unknown
}

export function createActionBroker(deps: ActionBrokerDeps): ActionBroker {
  const now = deps.now ?? Date.now
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const setTimeoutFn =
    deps.setTimeoutFn ?? ((fn: () => void, ms: number): unknown => setTimeout(fn, ms))
  const clearTimeoutFn =
    deps.clearTimeoutFn ??
    ((handle: unknown): void => clearTimeout(handle as ReturnType<typeof setTimeout>))

  let pending: PendingAction | null = null

  function settle(
    actionId: string,
    decision: 'approved' | 'denied' | 'timeout',
  ): boolean {
    const slot = pending
    if (!slot || slot.actionId !== actionId) return false
    clearTimeoutFn(slot.timer)
    pending = null
    slot.resolve({ actionId: slot.actionId, decision })
    return true
  }

  return {
    request(input) {
      if (pending) {
        return Promise.resolve({ actionId: crypto.randomUUID(), decision: 'denied' })
      }

      const actionId = crypto.randomUUID()
      const preview = input.tool.preview(input.args)
      const proposal: ActionProposal = {
        actionId,
        streamId: input.streamId,
        tool: input.tool.name,
        title: preview.title,
        details: preview.details,
        risk: input.tool.risk === 'read' ? 'auto' : 'confirm',
      }

      return new Promise<ActionRequestResult>((resolve) => {
        const slot: PendingAction = {
          actionId,
          streamId: input.streamId,
          resolve,
          timer: null,
        }
        pending = slot
        deps.emitProposal(proposal)
        if (pending === slot) {
          slot.timer = setTimeoutFn(() => {
            settle(actionId, 'timeout')
          }, timeoutMs)
        }
      })
    },

    respond(decision) {
      return settle(decision.actionId, decision.approved ? 'approved' : 'denied')
    },

    cancelStream(streamId) {
      if (pending && pending.streamId === streamId) {
        settle(pending.actionId, 'denied')
      }
    },

    cancelAll() {
      if (pending) {
        settle(pending.actionId, 'denied')
      }
    },

    hasPending() {
      return pending !== null
    },

    recordAudit(entry) {
      addAuditEntry(
        deps.db,
        {
          tool: entry.tool,
          argsSummary: entry.argsSummary,
          decision: entry.decision,
          outcome: entry.outcome,
        },
        now(),
      )
    },
  }
}

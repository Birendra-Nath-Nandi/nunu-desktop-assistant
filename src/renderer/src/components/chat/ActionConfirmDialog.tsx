import { useEffect, useRef, useState, type JSX } from 'react'
import { Button } from '../ui/Button'
import { useActionStore } from '@renderer/stores/actionStore'
import '@renderer/styles/action-dialog.css'

const APPROVAL_WINDOW_MS = 120_000
const APPROVAL_SECONDS = APPROVAL_WINDOW_MS / 1000
const TICK_MS = 500

interface CountdownTick {
  actionId: string
  seconds: number
}

function formatRemaining(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export function ActionConfirmDialog({
  onRespond,
}: {
  onRespond: (approved: boolean) => void
}): JSX.Element | null {
  const proposal = useActionStore((state) => state.proposal)
  const clearProposal = useActionStore((state) => state.clearProposal)
  const actionId = proposal?.actionId ?? null

  const [tick, setTick] = useState<CountdownTick | null>(null)
  const [sentForId, setSentForId] = useState<string | null>(null)
  const sentRef = useRef<string | null>(null)
  const onRespondRef = useRef(onRespond)
  onRespondRef.current = onRespond

  useEffect(() => {
    if (actionId === null) return undefined
    const deadline = Date.now() + APPROVAL_WINDOW_MS
    const timer = window.setInterval(() => {
      const remainingMs = Math.max(0, deadline - Date.now())
      setTick({ actionId, seconds: Math.ceil(remainingMs / 1000) })
      if (remainingMs === 0) {
        window.clearInterval(timer)
        useActionStore.getState().clearProposal(actionId)
      }
    }, TICK_MS)
    return () => window.clearInterval(timer)
  }, [actionId])

  useEffect(() => {
    if (actionId === null) return undefined
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || sentRef.current === actionId) return
      if (useActionStore.getState().proposal?.actionId !== actionId) return
      event.preventDefault()
      sentRef.current = actionId
      setSentForId(actionId)
      onRespondRef.current(false)
      useActionStore.getState().clearProposal(actionId)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [actionId])

  if (!proposal) return null

  const activeProposal = proposal
  const remainingSeconds =
    tick?.actionId === activeProposal.actionId ? tick.seconds : APPROVAL_SECONDS
  const sent = sentForId === activeProposal.actionId

  function handleRespond(approved: boolean): void {
    if (sentRef.current === activeProposal.actionId) return
    sentRef.current = activeProposal.actionId
    setSentForId(activeProposal.actionId)
    onRespond(approved)
    clearProposal(activeProposal.actionId)
  }

  return (
    <div className="action-dialog">
      <div
        className="action-dialog__panel"
        role="dialog"
        aria-modal="true"
        aria-label="Confirm action"
      >
        <p className="action-dialog__eyebrow">ACTION REQUEST</p>
        <div className="action-dialog__heading">
          <h2 className="action-dialog__title">{activeProposal.title}</h2>
          <span className="action-dialog__tool">{activeProposal.tool}</span>
        </div>
        <p className="action-dialog__details">{activeProposal.details}</p>
        <p className="action-dialog__risk">
          This action requires your approval before Nunu runs it. Trust is a two-way street.
        </p>
        <p className="action-dialog__countdown">{`Auto-deny in ${formatRemaining(remainingSeconds)}`}</p>
        <div className="action-dialog__actions">
          <Button variant="ghost" size="sm" onClick={() => handleRespond(false)} disabled={sent}>
            Deny
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleRespond(true)} disabled={sent}>
            Approve
          </Button>
        </div>
      </div>
    </div>
  )
}

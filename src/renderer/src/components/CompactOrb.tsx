import { useRef, type JSX, type PointerEvent } from 'react'
import { useToastStore } from '../stores/toastStore'
import '../styles/compact.css'

export function CompactOrb(): JSX.Element {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)

  async function restore(): Promise<void> {
    try {
      await window.nunu.window.setCompact(false)
    } catch {
      useToastStore.getState().push({ title: 'Could not restore the window.', tone: 'error' })
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>): void {
    const start = pointerStartRef.current
    pointerStartRef.current = null
    if (!start) return
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (distance < 4) void restore()
  }

  function handlePointerCancel(): void {
    pointerStartRef.current = null
  }

  return (
    <div
      className="compact-root"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <button
        type="button"
        className="compact-orb"
        aria-label="Restore Nunu"
        title="Restore Nunu"
      >
        <span className="compact-orb__halo" aria-hidden="true" />
        <span className="compact-orb__ring" aria-hidden="true" />
        <span className="compact-orb__core" aria-hidden="true" />
      </button>
    </div>
  )
}

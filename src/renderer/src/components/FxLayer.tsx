import { useEffect, useRef, type JSX } from 'react'
import type { CoreState, FxLevel } from '@shared/theme'
import { ParticleField } from './ParticleField'
import '../styles/fx.css'

export interface FxLayerProps {
  fx: FxLevel
  coreState: CoreState
}

function prefersReducedMotion(): boolean {
  const root = document.documentElement
  return (
    root.dataset.reducedMotion === 'true' ||
    root.dataset.osReducedMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function FxLayer({ fx, coreState }: FxLayerProps): JSX.Element {
  const layerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer || fx !== 'full') return undefined
    if (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) {
      return undefined
    }

    const layerElement: HTMLDivElement = layer
    let frameId: number | null = null
    let pointerX = 0
    let pointerY = 0

    function flushPointer(): void {
      frameId = null
      layerElement.style.setProperty('--pointer-x', `${pointerX}px`)
      layerElement.style.setProperty('--pointer-y', `${pointerY}px`)
    }

    function handlePointerMove(event: PointerEvent): void {
      if (prefersReducedMotion()) return
      pointerX = event.clientX
      pointerY = event.clientY
      if (frameId === null) {
        frameId = window.requestAnimationFrame(flushPointer)
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      if (frameId !== null) window.cancelAnimationFrame(frameId)
    }
  }, [fx])

  return (
    <div ref={layerRef} className="fx-layer" data-fx={fx} aria-hidden="true">
      <div className="fx-grid" />
      <ParticleField fx={fx} state={coreState} />
      <div className="fx-scanlines" />
      <div className="fx-grain" />
      <div className="fx-vignette" />
      <div className="fx-pointer" />
    </div>
  )
}

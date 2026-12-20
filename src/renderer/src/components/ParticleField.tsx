import { useEffect, useRef, type JSX } from 'react'
import type { CoreState, FxLevel } from '@shared/theme'
import {
  createParticles,
  particleCountFor,
  speedForState,
  stepParticles,
  type Particle,
  type Rng,
} from '../lib/particles'

export interface ParticleFieldProps {
  fx: FxLevel
  state: CoreState
}

export function ParticleField({ fx, state }: ParticleFieldProps): JSX.Element | null {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || fx === 'off') return undefined

    const count = particleCountFor(fx)
    if (count <= 0) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const canvasElement: HTMLCanvasElement = canvas
    const context: CanvasRenderingContext2D = ctx
    const rng: Rng = { next: () => Math.random() }
    const showLines = fx === 'full'
    const computed = getComputedStyle(canvasElement)
    const particleColor = computed.getPropertyValue('--orb-b').trim() || computed.color
    const maxLinkDistanceSq = 110 * 110

    let particles: Particle[] = []
    let cssWidth = 0
    let cssHeight = 0
    let frameId: number | null = null
    let lastTimestamp = 0

    function resize(): void {
      const width = canvasElement.clientWidth
      const height = canvasElement.clientHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const pixelWidth = Math.max(1, Math.round(width * dpr))
      const pixelHeight = Math.max(1, Math.round(height * dpr))

      if (canvasElement.width !== pixelWidth || canvasElement.height !== pixelHeight) {
        canvasElement.width = pixelWidth
        canvasElement.height = pixelHeight
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (width !== cssWidth || height !== cssHeight) {
        cssWidth = width
        cssHeight = height
        particles = width > 0 && height > 0 ? createParticles(count, width, height, rng) : []
      }
    }

    function draw(): void {
      context.clearRect(0, 0, cssWidth, cssHeight)

      if (showLines) {
        context.strokeStyle = particleColor
        context.lineWidth = 1
        context.globalAlpha = 0.08
        for (let i = 0; i < particles.length; i += 1) {
          const first = particles[i]
          if (!first) continue
          for (let j = i + 1; j < particles.length; j += 1) {
            const second = particles[j]
            if (!second) continue
            const dx = first.x - second.x
            const dy = first.y - second.y
            if (dx * dx + dy * dy <= maxLinkDistanceSq) {
              context.beginPath()
              context.moveTo(first.x, first.y)
              context.lineTo(second.x, second.y)
              context.stroke()
            }
          }
        }
      }

      context.fillStyle = particleColor
      for (const particle of particles) {
        context.globalAlpha = particle.alpha
        context.beginPath()
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
        context.fill()
      }
      context.globalAlpha = 1
    }

    function renderFrame(timestamp: number): void {
      frameId = null
      if (document.hidden) return

      const dt = lastTimestamp === 0 ? 0 : (timestamp - lastTimestamp) / 1000
      lastTimestamp = timestamp

      if (cssWidth > 0 && cssHeight > 0) {
        const speed = speedForState(stateRef.current)
        particles = stepParticles(particles, cssWidth, cssHeight, dt * speed)
        draw()
      } else {
        context.clearRect(0, 0, cssWidth, cssHeight)
      }

      if (!document.hidden) {
        frameId = window.requestAnimationFrame(renderFrame)
      }
    }

    function start(): void {
      if (frameId !== null || document.hidden) return
      lastTimestamp = 0
      frameId = window.requestAnimationFrame(renderFrame)
    }

    function stop(): void {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
        frameId = null
      }
    }

    function handleVisibilityChange(): void {
      if (document.hidden) stop()
      else start()
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvasElement)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    start()

    return () => {
      stop()
      observer.disconnect()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fx])

  if (fx === 'off' || particleCountFor(fx) === 0) return null

  return <canvas ref={canvasRef} className="fx-particles" aria-hidden="true" />
}

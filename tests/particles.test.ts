import { describe, expect, it, vi } from 'vitest'
import { CORE_STATES, FX_LEVELS } from '../src/shared/theme'
import {
  createParticles,
  particleCountFor,
  speedForState,
  stepParticles,
  type Particle,
  type Rng,
} from '../src/renderer/src/lib/particles'

function sequenceRng(values: number[]): Rng {
  let index = 0
  return {
    next(): number {
      const value = values[index]
      if (value === undefined) throw new Error('RNG sequence exhausted')
      index += 1
      return value
    },
  }
}

describe('particle simulation helpers', () => {
  it('creates the requested number of particles with deterministic values', () => {
    const rng = sequenceRng([
      0.5, 0.25, 0, 1, 0, 1,
      0, 1, 0.5, 0.5, 1, 0,
    ])

    const particles = createParticles(2, 200, 100, rng)

    expect(particles).toHaveLength(2)
    expect(particles[0]).toEqual({
      x: 100,
      y: 25,
      vx: -12,
      vy: 12,
      size: 0.6,
      alpha: 0.5,
    })
    expect(particles[1]).toEqual({
      x: 0,
      y: 100,
      vx: 0,
      vy: 0,
      size: 2.4,
      alpha: 0.15,
    })
  })

  it('keeps generated particles within bounds and uses only the injected rng', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random should not be called')
    })
    const rng = sequenceRng([0.1, 0.2, 0.3, 0.4, 0.5, 0.6])

    const particles = createParticles(1, 320, 180, rng)

    expect(particles).toHaveLength(1)
    const particle = particles[0]
    expect(particle).toBeDefined()
    if (particle) {
      expect(particle.x).toBeGreaterThanOrEqual(0)
      expect(particle.x).toBeLessThanOrEqual(320)
      expect(particle.y).toBeGreaterThanOrEqual(0)
      expect(particle.y).toBeLessThanOrEqual(180)
      expect(particle.vx).toBeGreaterThanOrEqual(-12)
      expect(particle.vx).toBeLessThanOrEqual(12)
      expect(particle.vy).toBeGreaterThanOrEqual(-12)
      expect(particle.vy).toBeLessThanOrEqual(12)
      expect(particle.size).toBeGreaterThanOrEqual(0.6)
      expect(particle.size).toBeLessThanOrEqual(2.4)
      expect(particle.alpha).toBeGreaterThanOrEqual(0.15)
      expect(particle.alpha).toBeLessThanOrEqual(0.5)
    }
    expect(randomSpy).not.toHaveBeenCalled()
    expect(createParticles(0, 320, 180, sequenceRng([]))).toEqual([])
  })

  it('advances particles and wraps across all four edges', () => {
    const particles: Particle[] = [
      { x: 199, y: 50, vx: 60, vy: 0, size: 1, alpha: 0.3 },
      { x: 5, y: 50, vx: -60, vy: 0, size: 1, alpha: 0.3 },
      { x: 50, y: 199, vx: 0, vy: 60, size: 1, alpha: 0.3 },
      { x: 50, y: 5, vx: 0, vy: -60, size: 1, alpha: 0.3 },
    ]

    const next = stepParticles(particles, 200, 200, 0.1)

    expect(next).not.toBe(particles)
    next.forEach((particle, index) => expect(particle).not.toBe(particles[index]))
    expect(next.map((particle) => [particle.x, particle.y])).toEqual([
      [5, 50],
      [199, 50],
      [50, 5],
      [50, 199],
    ])
    expect(particles[0]?.x).toBe(199)
  })

  it('clamps dt to the 0 to 0.1 second range', () => {
    const base: Particle = { x: 10, y: 20, vx: 30, vy: 20, size: 1, alpha: 0.3 }

    const slow = stepParticles([base], 500, 500, 0.05)
    const clampedHigh = stepParticles([base], 500, 500, 5)
    const maxStep = stepParticles([base], 500, 500, 0.1)
    const clampedLow = stepParticles([base], 500, 500, -1)

    expect(slow[0]?.x).toBeCloseTo(base.x + 1.5)
    expect(slow[0]?.y).toBeCloseTo(base.y + 1)
    expect(clampedHigh[0]).toEqual(maxStep[0])
    expect(clampedLow[0]).toEqual(base)
  })

  it('maps FX levels to particle counts', () => {
    expect(FX_LEVELS).toEqual(['full', 'subtle', 'off'])
    expect(particleCountFor('full')).toBe(70)
    expect(particleCountFor('subtle')).toBe(28)
    expect(particleCountFor('off')).toBe(0)
  })

  it('maps core states to speed multipliers', () => {
    expect(CORE_STATES).toEqual(['idle', 'listening', 'thinking', 'speaking', 'alert'])
    expect(speedForState('idle')).toBe(1)
    expect(speedForState('listening')).toBe(1.4)
    expect(speedForState('thinking')).toBe(2.2)
    expect(speedForState('speaking')).toBe(1.8)
    expect(speedForState('alert')).toBe(2.6)
  })
})

import type { CoreState, FxLevel } from '@shared/theme'

export interface Rng {
  next(): number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
}

const MIN_SPEED = -12
const MAX_SPEED = 12
const MIN_SIZE = 0.6
const MAX_SIZE = 2.4
const MIN_ALPHA = 0.15
const MAX_ALPHA = 0.5
const MAX_STEP_SECONDS = 0.1

const PARTICLE_COUNTS: Record<FxLevel, number> = {
  full: 70,
  subtle: 28,
  off: 0,
}

const STATE_SPEEDS: Record<CoreState, number> = {
  idle: 1,
  listening: 1.4,
  thinking: 2.2,
  speaking: 1.8,
  alert: 2.6,
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * t
}

function wrap(value: number, max: number): number {
  if (max <= 0) return 0
  return ((value % max) + max) % max
}

export function createParticles(
  count: number,
  width: number,
  height: number,
  rng: Rng,
): Particle[] {
  const particles: Particle[] = []
  for (let index = 0; index < count; index += 1) {
    particles.push({
      x: rng.next() * width,
      y: rng.next() * height,
      vx: lerp(MIN_SPEED, MAX_SPEED, rng.next()),
      vy: lerp(MIN_SPEED, MAX_SPEED, rng.next()),
      size: lerp(MIN_SIZE, MAX_SIZE, rng.next()),
      alpha: lerp(MIN_ALPHA, MAX_ALPHA, rng.next()),
    })
  }
  return particles
}

export function stepParticles(
  particles: Particle[],
  width: number,
  height: number,
  dtSeconds: number,
): Particle[] {
  const dt = Math.min(MAX_STEP_SECONDS, Math.max(0, dtSeconds))
  return particles.map((particle) => ({
    ...particle,
    x: wrap(particle.x + particle.vx * dt, width),
    y: wrap(particle.y + particle.vy * dt, height),
  }))
}

export function particleCountFor(fx: FxLevel): number {
  return PARTICLE_COUNTS[fx]
}

export function speedForState(state: CoreState): number {
  return STATE_SPEEDS[state]
}

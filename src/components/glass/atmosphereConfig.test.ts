import { describe, expect, it } from 'vitest'
import {
  computeDualZoneForce,
  getAtmosphereIntensity,
  project3DPoint,
  smoothFactor,
} from './atmosphereConfig'

describe('atmosphereConfig', () => {
  it('assigns calibrated intensity levels across routes', () => {
    expect(getAtmosphereIntensity('/')).toBe(1.0)
    expect(getAtmosphereIntensity('/signin')).toBe(0.88)
    expect(getAtmosphereIntensity('/members')).toBe(0.74)
    expect(getAtmosphereIntensity('/events')).toBe(0.74)
    expect(getAtmosphereIntensity('/community')).toBe(0.56)
    expect(getAtmosphereIntensity('/community/web-dev')).toBe(0.56)
    expect(getAtmosphereIntensity('/projects/abc-123')).toBe(0.56)
    expect(getAtmosphereIntensity('/about')).toBe(0.56)
    expect(getAtmosphereIntensity('/privacy')).toBe(0.42)
    expect(getAtmosphereIntensity('/admin')).toBe(0.42)
    expect(getAtmosphereIntensity('/app/home')).toBe(0.42)
    expect(getAtmosphereIntensity('/unknown-route')).toBe(0.88)
  })

  it('repels in the inner zone, attracts in the outer halo, and zeroes beyond radius', () => {
    const inner = computeDualZoneForce(40, 0, 120, 260, 20, 0)
    expect(inner.fx).toBeGreaterThan(0)
    expect(inner.lift).toBeGreaterThan(0)

    const outer = computeDualZoneForce(190, 0, 120, 260, 20, 0)
    expect(outer.fx).toBeLessThan(0)
    expect(outer.lift).toBeGreaterThan(0)

    const far = computeDualZoneForce(320, 0, 120, 260, 20, 0)
    expect(far).toEqual({ fx: 0, fy: 0, lift: 0 })
  })

  it('projects 3D points with true perspective scaling and clips behind near plane', () => {
    const cam = { x: 0, y: 0, yaw: 0, pitch: 0, focalLength: 600 }
    const near = project3DPoint(100, 0, 300, cam, 640, 400)
    const far = project3DPoint(100, 0, 1200, cam, 640, 400)
    const clipped = project3DPoint(0, 0, 10, cam, 640, 400)

    expect(near.visible).toBe(true)
    expect(far.visible).toBe(true)
    expect(near.scale).toBeCloseTo(2.0)
    expect(far.scale).toBeCloseTo(0.5)
    expect(near.sx - 640).toBeGreaterThan(far.sx - 640)
    expect(clipped.visible).toBe(false)
  })

  it('computes bounded frame-rate independent smoothing factors', () => {
    const s60 = smoothFactor(4, 1 / 60)
    const s30 = smoothFactor(4, 1 / 30)
    expect(s60).toBeGreaterThan(0)
    expect(s60).toBeLessThan(1)
    expect(s30).toBeGreaterThan(s60)
    // Two 60Hz steps should closely equal one 30Hz step
    const twoSteps = 1 - (1 - s60) * (1 - s60)
    expect(twoSteps).toBeCloseTo(s30, 5)
  })
})

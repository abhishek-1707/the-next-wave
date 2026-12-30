import { describe, expect, it } from 'vitest'
import { computeDualZoneForce, getAtmosphereIntensity } from './atmosphereConfig'

describe('atmosphereConfig', () => {
  it('assigns calibrated intensity levels across routes', () => {
    expect(getAtmosphereIntensity('/')).toBe(1.0)
    expect(getAtmosphereIntensity('/signin')).toBe(0.88)
    expect(getAtmosphereIntensity('/members')).toBe(0.72)
    expect(getAtmosphereIntensity('/events')).toBe(0.72)
    expect(getAtmosphereIntensity('/community')).toBe(0.52)
    expect(getAtmosphereIntensity('/community/web-dev')).toBe(0.52)
    expect(getAtmosphereIntensity('/projects/abc-123')).toBe(0.52)
    expect(getAtmosphereIntensity('/about')).toBe(0.52)
    expect(getAtmosphereIntensity('/privacy')).toBe(0.4)
    expect(getAtmosphereIntensity('/admin')).toBe(0.4)
    expect(getAtmosphereIntensity('/app/home')).toBe(0.4)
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
})

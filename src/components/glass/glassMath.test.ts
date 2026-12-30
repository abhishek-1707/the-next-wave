import { describe, expect, it } from 'vitest'
import { clamp, computeLocalPointerMetrics, nextMenuIndex } from './glassMath'

describe('glassMath', () => {
  it('clamps out-of-range coordinates cleanly', () => {
    expect(clamp(-5, 0, 1)).toBe(0)
    expect(clamp(0.4, 0, 1)).toBe(0.4)
    expect(clamp(2.5, 0, 1)).toBe(1)
  })

  it('computes centered zero tilt and bounded corner specular metrics', () => {
    const rect = { left: 100, top: 200, width: 200, height: 100 }
    expect(computeLocalPointerMetrics(200, 250, rect, 4)).toEqual({
      percentX: 50,
      percentY: 50,
      tiltX: -0,
      tiltY: 0,
    })

    const topLeft = computeLocalPointerMetrics(100, 200, rect, 4)
    expect(topLeft.percentX).toBe(0)
    expect(topLeft.percentY).toBe(0)
    expect(topLeft.tiltX).toBe(4)
    expect(topLeft.tiltY).toBe(-4)

    const outside = computeLocalPointerMetrics(500, 500, rect, 4)
    expect(outside.percentX).toBe(100)
    expect(outside.percentY).toBe(100)
    expect(outside.tiltX).toBe(-4)
    expect(outside.tiltY).toBe(4)
  })

  it('wraps keyboard menu indices predictably', () => {
    expect(nextMenuIndex(0, 4, 'ArrowDown')).toBe(1)
    expect(nextMenuIndex(3, 4, 'ArrowDown')).toBe(0)
    expect(nextMenuIndex(0, 4, 'ArrowUp')).toBe(3)
    expect(nextMenuIndex(2, 4, 'Home')).toBe(0)
    expect(nextMenuIndex(1, 4, 'End')).toBe(3)
    expect(nextMenuIndex(0, 0, 'ArrowDown')).toBe(-1)
  })
})

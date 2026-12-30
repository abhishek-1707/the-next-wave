export const DEFAULT_MAX_TILT_DEG = 2.4

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

export type LocalPointerMetrics = {
  percentX: number
  percentY: number
  tiltX: number
  tiltY: number
}

export function computeLocalPointerMetrics(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxTiltDeg = DEFAULT_MAX_TILT_DEG,
): LocalPointerMetrics {
  const safeW = rect.width > 0 ? rect.width : 1
  const safeH = rect.height > 0 ? rect.height : 1
  const nx = clamp((clientX - rect.left) / safeW, 0, 1)
  const ny = clamp((clientY - rect.top) / safeH, 0, 1)

  return {
    percentX: nx * 100,
    percentY: ny * 100,
    tiltX: -(ny - 0.5) * 2 * maxTiltDeg,
    tiltY: (nx - 0.5) * 2 * maxTiltDeg,
  }
}

export function nextMenuIndex(
  current: number,
  total: number,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End',
): number {
  if (total <= 0) return -1
  if (key === 'Home') return 0
  if (key === 'End') return total - 1
  if (key === 'ArrowDown') return (current + 1 + total) % total
  return (current - 1 + total) % total
}

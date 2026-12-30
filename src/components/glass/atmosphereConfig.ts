export function getAtmosphereIntensity(pathname: string): number {
  const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')

  if (path === '/') return 1.0

  if (
    path === '/signin' ||
    path === '/signup' ||
    path === '/reset-password'
  ) {
    return 0.88
  }

  if (
    path === '/guidelines' ||
    path === '/privacy' ||
    path === '/terms' ||
    path === '/admin' ||
    path === '/profile/edit' ||
    path.startsWith('/app/')
  ) {
    return 0.42
  }

  if (
    path === '/community' ||
    path.startsWith('/community/') ||
    path.startsWith('/projects/') ||
    path.startsWith('/members/') ||
    path === '/about'
  ) {
    return 0.56
  }

  if (
    path === '/members' ||
    path === '/projects' ||
    path === '/events' ||
    path === '/learn' ||
    path === '/collaborate' ||
    path === '/mentorship' ||
    path === '/achievements' ||
    path === '/opportunities' ||
    path === '/organizations' ||
    path.startsWith('/organizations/')
  ) {
    return 0.74
  }

  // Spatial 404 or any other unknown view
  return 0.88
}

export type DualZoneForce = {
  fx: number
  fy: number
  lift: number
}

/**
 * Dual-zone cursor force field:
 * - Outer zone (innerR .. outerR): subtle attraction + light tangential swirl
 * - Inner zone (0 .. innerR): smooth outward liquid-lens repulsion
 */
export function computeDualZoneForce(
  dx: number,
  dy: number,
  innerRadius: number,
  outerRadius: number,
  maxPush: number,
  swirlStrength = 0.22,
): DualZoneForce {
  const distSq = dx * dx + dy * dy
  if (distSq <= 1 || distSq >= outerRadius * outerRadius) {
    return { fx: 0, fy: 0, lift: 0 }
  }

  const dist = Math.sqrt(distSq)
  const nx = dx / dist
  const ny = dy / dist

  if (dist < innerRadius) {
    const t = 1 - dist / innerRadius
    const wave = 0.65 + 0.35 * Math.sin(Math.PI * (dist / innerRadius))
    const repel = t * t * wave
    return {
      fx: nx * repel * maxPush + -ny * repel * maxPush * swirlStrength,
      fy: ny * repel * maxPush + nx * repel * maxPush * swirlStrength,
      lift: Math.min(1, t * 0.95),
    }
  }

  const span = outerRadius - innerRadius
  const band = (dist - innerRadius) / (span > 0 ? span : 1)
  const attract = Math.sin(band * Math.PI) * 0.3
  return {
    fx: -nx * attract * maxPush + -ny * attract * maxPush * swirlStrength * 0.75,
    fy: -ny * attract * maxPush + nx * attract * maxPush * swirlStrength * 0.75,
    lift: Math.min(1, attract * 1.15),
  }
}

export type Projected3DPoint = {
  sx: number
  sy: number
  scale: number
  zRel: number
  visible: boolean
}

export type Camera3DState = {
  x: number
  y: number
  yaw: number
  pitch: number
  focalLength: number
}

/**
 * Projects a 3D world point (origin at viewport center, +Z into screen)
 * through a calm pinhole camera with gentle yaw/pitch rotation.
 */
export function project3DPoint(
  wx: number,
  wy: number,
  wz: number,
  cam: Camera3DState,
  halfW: number,
  halfH: number,
): Projected3DPoint {
  const rx = wx - cam.x
  const ry = wy - cam.y
  const rz = wz

  const cosY = Math.cos(cam.yaw)
  const sinY = Math.sin(cam.yaw)
  const tx = rx * cosY + rz * sinY
  const tz1 = -rx * sinY + rz * cosY

  const cosP = Math.cos(cam.pitch)
  const sinP = Math.sin(cam.pitch)
  const ty = ry * cosP - tz1 * sinP
  const zRel = ry * sinP + tz1 * cosP

  if (zRel <= 40) {
    return { sx: 0, sy: 0, scale: 0, zRel, visible: false }
  }

  const scale = cam.focalLength / zRel
  return {
    sx: halfW + tx * scale,
    sy: halfH + ty * scale,
    scale,
    zRel,
    visible: true,
  }
}

/**
 * Frame-rate independent exponential smoothing factor.
 */
export function smoothFactor(ratePerSec: number, dt: number): number {
  return 1 - Math.exp(-ratePerSec * dt)
}

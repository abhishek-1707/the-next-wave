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
    return 0.4
  }

  if (
    path === '/community' ||
    path.startsWith('/community/') ||
    path.startsWith('/projects/') ||
    path.startsWith('/members/') ||
    path === '/about'
  ) {
    return 0.52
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
    return 0.72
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
  swirlStrength = 0.25,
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
    const repel = t * t * (0.65 + 0.35 * Math.sin(Math.PI * (dist / innerRadius)))
    return {
      fx: nx * repel * maxPush + -ny * repel * maxPush * swirlStrength,
      fy: ny * repel * maxPush + nx * repel * maxPush * swirlStrength,
      lift: Math.min(1, t * 0.95),
    }
  }

  const span = outerRadius - innerRadius
  const band = (dist - innerRadius) / (span > 0 ? span : 1)
  const attract = Math.sin(band * Math.PI) * 0.32
  return {
    fx: -nx * attract * maxPush + -ny * attract * maxPush * swirlStrength * 0.8,
    fy: -ny * attract * maxPush + nx * attract * maxPush * swirlStrength * 0.8,
    lift: Math.min(1, attract * 1.15),
  }
}

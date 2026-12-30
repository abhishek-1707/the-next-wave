import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { computeDualZoneForce, getAtmosphereIntensity } from './atmosphereConfig'
import { usePointerPosition, usePointerRipple } from './PointerGlassProvider'

type GlyphNode = {
  bx: number
  by: number
  ox: number
  oy: number
  vx: number
  vy: number
  layer: 0 | 1 | 2
  char: string
  phase: number
  driftSpeed: number
  driftAmpX: number
  driftAmpY: number
  baseAlpha: number
  mutateAt: number
  fadeDir: 0 | -1 | 1
  fade: number
}

type AmbientParticle = {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alpha: number
  phase: number
  speed: number
  tone: 0 | 1 | 2
}

type EphemeralFormation = {
  text: string
  x: number
  y: number
  age: number
  formDur: number
  holdDur: number
  dissolveDur: number
  seed: number
  driftX: number
  driftY: number
}

type RippleRing = {
  x: number
  y: number
  radius: number
  maxRadius: number
  strength: number
}

const FAR_POOL = ['0', '1', '·', ':', ';', '_', '-', '.']
const MID_POOL = ['{', '}', '<', '>', '/', ';', '=>', '[]', '()', '&&', '::', '!=', '[', ']', '(', ')', '~', '|']
const ACCENT_POOL = ['{', '}', '<', '>', '/', '0', '1', ';', '+', '*', '#']
const FORMATIONS_POOL = [
  '{ next }',
  'fn() =>',
  'async ()',
  '0x3F',
  '=> ship',
  '// build',
  '[01]',
  'learn()',
  'const w =',
  '{ open }',
  '=> grow',
  '<wave/>',
  'git push',
  'api/v1',
]

const MAX_RIPPLES = 4
const INNER_RADIUS = 128
const OUTER_RADIUS = 265
const FONT_FAMILY = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"

function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function pickFrom<T>(pool: readonly T[], rand: () => number): T {
  return pool[Math.floor(rand() * pool.length) % pool.length]
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t)
}

function buildGlyphs(width: number, height: number, isMobile: boolean): GlyphNode[] {
  const stepX = isMobile ? 76 : 62
  const stepY = isMobile ? 68 : 56
  const cols = Math.ceil(width / stepX) + 1
  const rows = Math.ceil(height / stepY) + 1
  const rand = seededRandom(20261231 ^ (cols * 97) ^ (rows * 211))
  const nodes: GlyphNode[] = []

  for (let r = 0; r < rows; r += 1) {
    const rowShift = (r % 2) * (stepX * 0.44)
    for (let c = 0; c < cols; c += 1) {
      // Generous open pockets so glyphs float naturally like digital mist
      if (rand() < (isMobile ? 0.36 : 0.28)) continue

      const bx = c * stepX + rowShift + (rand() - 0.5) * (stepX * 0.42) - 10
      const by = r * stepY + (rand() - 0.5) * (stepY * 0.42) + 8

      const roll = rand()
      let layer: 0 | 1 | 2
      let char: string
      let baseAlpha: number
      let driftAmpX: number
      let driftAmpY: number

      if (roll > 0.84) {
        layer = 2
        char = pickFrom(ACCENT_POOL, rand)
        baseAlpha = isMobile ? 0.16 + rand() * 0.08 : 0.18 + rand() * 0.12
        driftAmpX = 11
        driftAmpY = 8
      } else if (roll > 0.48) {
        layer = 1
        char = pickFrom(MID_POOL, rand)
        baseAlpha = isMobile ? 0.10 + rand() * 0.05 : 0.105 + rand() * 0.085
        driftAmpX = 8
        driftAmpY = 6
      } else {
        layer = 0
        char = pickFrom(FAR_POOL, rand)
        baseAlpha = isMobile ? 0.06 + rand() * 0.04 : 0.06 + rand() * 0.055
        driftAmpX = 5
        driftAmpY = 4
      }

      nodes.push({
        bx,
        by,
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
        layer,
        char,
        phase: rand() * Math.PI * 2,
        driftSpeed: 0.2 + rand() * 0.38,
        driftAmpX,
        driftAmpY,
        baseAlpha,
        mutateAt: 2.8 + rand() * 7,
        fadeDir: 0,
        fade: 1,
      })
    }
  }

  return nodes
}

function buildParticles(width: number, height: number, isMobile: boolean): AmbientParticle[] {
  const count = isMobile ? 14 : 36
  const rand = seededRandom(773311 ^ Math.floor(width) ^ Math.floor(height * 3))
  const list: AmbientParticle[] = []

  for (let i = 0; i < count; i += 1) {
    const toneRoll = rand()
    list.push({
      x: rand() * width,
      y: rand() * height,
      vx: 0,
      vy: 0,
      radius: 0.9 + rand() * 1.4,
      alpha: 0.18 + rand() * 0.34,
      phase: rand() * Math.PI * 2,
      speed: 7 + rand() * 13,
      tone: toneRoll > 0.68 ? 2 : toneRoll > 0.32 ? 1 : 0,
    })
  }
  return list
}

function spawnFormation(
  width: number,
  height: number,
  rand: () => number,
  preferOuter: boolean,
  isMobile: boolean,
): EphemeralFormation {
  const marginX = isMobile ? 56 : 110
  const marginY = isMobile ? 96 : 120
  let x = marginX + rand() * Math.max(80, width - marginX * 2)
  const y = marginY + rand() * Math.max(80, height - marginY * 2)

  // On hero/reading views bias formations softly outside the primary left/center headline block
  if (preferOuter && !isMobile && rand() > 0.28) {
    x = width * (0.58 + rand() * 0.34)
  }

  return {
    text: pickFrom(FORMATIONS_POOL, rand),
    x,
    y,
    age: 0,
    formDur: 1.15,
    holdDur: 2.8 + rand() * 1.8,
    dissolveDur: 1.25,
    seed: rand() * Math.PI * 2,
    driftX: (rand() > 0.5 ? 1 : -1) * (5 + rand() * 7),
    driftY: -3 + rand() * 6,
  }
}

function getPalette(isLight: boolean) {
  if (isLight) {
    return {
      currentA: [2, 132, 199] as const,
      currentB: [56, 189, 248] as const,
      currentC: [3, 105, 161] as const,
      currentAlpha: 0.1,
      glowInner: 'rgba(2, 132, 199, 0.085)',
      glowMid: 'rgba(56, 189, 248, 0.03)',
      lensRim: 'rgba(2, 132, 199, 0.14)',
      layerRgb: [
        [71, 85, 105],
        [51, 65, 85],
        [2, 132, 199],
      ] as const,
      particleRgb: [
        [56, 189, 248],
        [2, 132, 199],
        [15, 23, 42],
      ] as const,
      highlightRgb: [3, 105, 161] as const,
      formationRgb: [2, 132, 199] as const,
      rippleStroke: '2, 132, 199',
    }
  }
  return {
    currentA: [3, 105, 161] as const,
    currentB: [14, 165, 233] as const,
    currentC: [56, 189, 248] as const,
    currentAlpha: 0.16,
    glowInner: 'rgba(56, 189, 248, 0.095)',
    glowMid: 'rgba(14, 165, 233, 0.03)',
    lensRim: 'rgba(125, 211, 252, 0.1)',
    layerRgb: [
      [148, 163, 184],
      [184, 197, 214],
      [56, 189, 248],
    ] as const,
    particleRgb: [
      [56, 189, 248],
      [125, 211, 252],
      [186, 230, 253],
    ] as const,
    highlightRgb: [125, 211, 252] as const,
    formationRgb: [125, 211, 252] as const,
    rippleStroke: '56, 189, 248',
  }
}

/**
 * Persistent "Living Digital Atmosphere" canvas mounted once outside
 * key={location.pathname} so currents, particles, formations, and ripples
 * stay alive seamlessly across every route with per-route intensity scaling.
 */
export default function AsciiEnvironment() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pathnameRef = useRef('/')
  const pointerTargetRef = useRef({ x: -9999, y: -9999, active: false })
  const ripplesRef = useRef<RippleRing[]>([])
  const location = useLocation()

  useEffect(() => {
    pathnameRef.current = location.pathname
  }, [location.pathname])

  usePointerPosition((sample) => {
    pointerTargetRef.current.x = sample.x
    pointerTargetRef.current.y = sample.y
    pointerTargetRef.current.active = sample.active
  })

  usePointerRipple((event) => {
    const rings = ripplesRef.current
    if (rings.length >= MAX_RIPPLES) rings.shift()
    rings.push({
      x: event.x,
      y: event.y,
      radius: 10,
      maxRadius: event.pointerType === 'mouse' ? 370 : 260,
      strength: event.pointerType === 'mouse' ? 1 : 0.78,
    })
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    // Reusable half-res offscreen canvas for velvety flowing light currents
    const flowCanvas = document.createElement('canvas')
    const flowCtx = flowCanvas.getContext('2d', { alpha: true })

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarseQuery = window.matchMedia('(pointer: coarse)')
    let reducedMotion = motionQuery.matches
    let isTouch = coarseQuery.matches
    let isLight = document.documentElement.dataset.theme === 'light'
    let width = window.innerWidth
    let height = window.innerHeight
    let isMobile = width < 768
    let dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    let flowScale = 0.28
    let flowW = 320
    let flowH = 200

    let nodes: GlyphNode[] = []
    let particles: AmbientParticle[] = []
    let formations: EphemeralFormation[] = []

    const smoothedPointer = { x: width * 0.62, y: height * 0.36, vx: 0, vy: 0, presence: 0 }
    let intensity = getAtmosphereIntensity(pathnameRef.current)
    let elapsed = 0
    let lastTs = 0
    let rafId = 0
    let resizeTimer = 0
    const mutateRand = seededRandom(551199)
    const formRand = seededRandom(424242)

    function seedFormations() {
      const targetCount = isMobile ? 1 : 3
      const preferOuter = pathnameRef.current === '/' || intensity <= 0.6
      formations = []
      for (let i = 0; i < targetCount; i += 1) {
        const f = spawnFormation(width, height, formRand, preferOuter, isMobile)
        // Stagger initial ages so formations aren't synchronized
        f.age = i * 1.9
        formations.push(f)
      }
    }

    function resize() {
      width = window.innerWidth
      height = window.innerHeight
      isMobile = width < 768
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      flowScale = isMobile ? 0.3 : 0.42
      flowW = Math.max(160, Math.round(width * flowScale))
      flowH = Math.max(100, Math.round(height * flowScale))

      if (!canvas || !ctx) return
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'

      flowCanvas.width = flowW
      flowCanvas.height = flowH

      nodes = buildGlyphs(width, height, isMobile)
      particles = buildParticles(width, height, isMobile)
      seedFormations()
    }

    function drawFlowingCurrents(palette: ReturnType<typeof getPalette>, time: number, envIntensity: number) {
      if (!flowCtx || !ctx) return
      flowCtx.clearRect(0, 0, flowW, flowH)

      const prevOp = flowCtx.globalCompositeOperation
      flowCtx.globalCompositeOperation = isLight ? 'source-over' : 'lighter'

      const ribbons = [
        {
          yFrac: 0.24,
          amp: 0.14,
          freq: 1.0,
          speed: 0.24,
          phase: 0.2,
          thickness: 0.42,
          rgb: palette.currentA,
          alpha: palette.currentAlpha * 1.05,
        },
        {
          yFrac: 0.56,
          amp: 0.18,
          freq: 0.85,
          speed: -0.19,
          phase: 2.1,
          thickness: 0.48,
          rgb: palette.currentB,
          alpha: palette.currentAlpha * 0.72,
        },
        {
          yFrac: 0.78,
          amp: 0.12,
          freq: 1.25,
          speed: 0.16,
          phase: 4.3,
          thickness: 0.36,
          rgb: palette.currentA,
          alpha: palette.currentAlpha * 0.82,
        },
        {
          yFrac: 0.36,
          amp: 0.16,
          freq: 1.15,
          speed: 0.31,
          phase: 1.4,
          thickness: 0.26,
          rgb: palette.currentC,
          alpha: palette.currentAlpha * 0.48,
        },
      ]

      // Subtle liquid deflection around cursor inside the flowing current layer
      const cursorFx = smoothedPointer.x * flowScale
      const cursorFy = smoothedPointer.y * flowScale

      for (let i = 0; i < ribbons.length; i += 1) {
        const rb = ribbons[i]
        const baseY = flowH * rb.yFrac
        const amp = flowH * rb.amp
        const shift = Math.sin(time * rb.speed + rb.phase)
        const c1x = flowW * (0.28 + 0.08 * Math.cos(time * 0.18 + rb.phase))
        const c1y = baseY + Math.sin(time * rb.speed * 1.1 + rb.phase) * amp
        const c2x = flowW * (0.72 - 0.08 * Math.sin(time * 0.14 + rb.phase))
        const c2y = baseY - Math.cos(time * rb.speed * 0.9 + rb.phase * 1.2) * amp
        const startY = baseY + shift * amp * 0.5
        const endY = baseY - shift * amp * 0.45

        const warp =
          smoothedPointer.presence > 0.02
            ? Math.max(-1, Math.min(1, (cursorFy - baseY) / (flowH * 0.5))) * 14 * smoothedPointer.presence
            : 0

        const grad = flowCtx.createLinearGradient(0, startY, flowW, endY)
        const peak = (rb.alpha * envIntensity).toFixed(3)
        grad.addColorStop(0, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, 0)`)
        grad.addColorStop(0.28, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, ${peak})`)
        grad.addColorStop(0.68, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, ${(rb.alpha * envIntensity * 0.85).toFixed(3)})`)
        grad.addColorStop(1, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, 0)`)

        // Three soft feathering passes melt ribbon edges into seamless liquid currents
        const coreWidth = flowH * rb.thickness
        flowCtx.strokeStyle = grad
        flowCtx.lineCap = 'round'

        flowCtx.globalAlpha = 0.14
        flowCtx.lineWidth = coreWidth * 2.2
        flowCtx.beginPath()
        flowCtx.moveTo(-flowW * 0.12, startY)
        flowCtx.bezierCurveTo(c1x, c1y + warp, c2x, c2y - warp * 0.6, flowW * 1.12, endY)
        flowCtx.stroke()

        flowCtx.globalAlpha = 0.24
        flowCtx.lineWidth = coreWidth * 1.35
        flowCtx.beginPath()
        flowCtx.moveTo(-flowW * 0.12, startY)
        flowCtx.bezierCurveTo(c1x, c1y + warp, c2x, c2y - warp * 0.6, flowW * 1.12, endY)
        flowCtx.stroke()

        flowCtx.globalAlpha = 0.34
        flowCtx.lineWidth = coreWidth * 0.72
        flowCtx.beginPath()
        flowCtx.moveTo(-flowW * 0.12, startY)
        flowCtx.bezierCurveTo(c1x, c1y + warp, c2x, c2y - warp * 0.6, flowW * 1.12, endY)
        flowCtx.stroke()
      }

      // Localized soft cursor luminous pocket blended into the current
      if (smoothedPointer.presence > 0.02) {
        const pr = Math.max(40, flowW * 0.28)
        const pGrad = flowCtx.createRadialGradient(cursorFx, cursorFy, 0, cursorFx, cursorFy, pr)
        pGrad.addColorStop(0, `rgba(${palette.currentC[0]}, ${palette.currentC[1]}, ${palette.currentC[2]}, ${(0.22 * envIntensity).toFixed(3)})`)
        pGrad.addColorStop(0.55, `rgba(${palette.currentB[0]}, ${palette.currentB[1]}, ${palette.currentB[2]}, ${(0.08 * envIntensity).toFixed(3)})`)
        pGrad.addColorStop(1, 'rgba(0,0,0,0)')
        flowCtx.globalAlpha = smoothedPointer.presence
        flowCtx.fillStyle = pGrad
        flowCtx.beginPath()
        flowCtx.arc(cursorFx, cursorFy, pr, 0, Math.PI * 2)
        flowCtx.fill()
      }

      flowCtx.globalAlpha = 1
      flowCtx.globalCompositeOperation = prevOp
      ctx.drawImage(flowCanvas, 0, 0, width, height)
    }

    function drawFrame(dt: number, animate: boolean) {
      if (!ctx) return
      const palette = getPalette(isLight)
      ctx.clearRect(0, 0, width, height)

      // Smoothly lerp intensity based on current route (zero remounts)
      const targetIntensity = getAtmosphereIntensity(pathnameRef.current)
      intensity += (targetIntensity - intensity) * (animate ? 0.055 : 1)

      // Smooth cursor position + track gentle velocity for directional shimmer
      const target = pointerTargetRef.current
      if (animate && !isTouch && target.active) {
        const prevX = smoothedPointer.x
        const prevY = smoothedPointer.y
        smoothedPointer.x += (target.x - smoothedPointer.x) * 0.13
        smoothedPointer.y += (target.y - smoothedPointer.y) * 0.13
        smoothedPointer.vx = (smoothedPointer.vx + (smoothedPointer.x - prevX)) * 0.72
        smoothedPointer.vy = (smoothedPointer.vy + (smoothedPointer.y - prevY)) * 0.72
        smoothedPointer.presence += (1 - smoothedPointer.presence) * 0.1
      } else {
        smoothedPointer.vx *= animate ? 0.85 : 0
        smoothedPointer.vy *= animate ? 0.85 : 0
        smoothedPointer.presence *= animate ? 0.93 : 0
      }

      // 0. Flowing atmospheric light currents (offscreen upscaled)
      drawFlowingCurrents(palette, elapsed, intensity)

      // Soft localized cursor luminous field (no harsh wireframe ring)
      if (animate && smoothedPointer.presence > 0.02) {
        const gRadius = 250
        const grad = ctx.createRadialGradient(
          smoothedPointer.x,
          smoothedPointer.y,
          0,
          smoothedPointer.x,
          smoothedPointer.y,
          gRadius,
        )
        grad.addColorStop(0, palette.glowInner)
        grad.addColorStop(0.45, palette.glowMid)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.globalAlpha = smoothedPointer.presence * Math.max(0.55, intensity)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(smoothedPointer.x, smoothedPointer.y, gRadius, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }

      // Advance click/tap ripple refraction rings
      const ripples = ripplesRef.current
      if (animate) {
        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const ring = ripples[i]
          ring.radius += dt * 320
          if (ring.radius >= ring.maxRadius) {
            ripples.splice(i, 1)
          } else {
            const p = ring.radius / ring.maxRadius
            const ringAlpha = (1 - p) * (1 - p) * 0.16 * ring.strength * Math.max(0.5, intensity)
            ctx.strokeStyle = `rgba(${palette.rippleStroke}, ${ringAlpha.toFixed(3)})`
            ctx.lineWidth = 1.2
            ctx.beginPath()
            ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2)
            ctx.stroke()
          }
        }
      }

      // 1 & 2. Floating ASCII & syntax characters with flow drift + dual-zone mouse field
      const fonts = [`11px ${FONT_FAMILY}`, `11.5px ${FONT_FAMILY}`, `12.5px ${FONT_FAMILY}`]
      const maxPushByLayer = [6, 14, 24]

      for (let layerIdx = 0; layerIdx <= 2; layerIdx += 1) {
        ctx.font = fonts[layerIdx]
        const baseRgb = palette.layerRgb[layerIdx]
        const maxPush = maxPushByLayer[layerIdx]

        for (let i = 0; i < nodes.length; i += 1) {
          const node = nodes[i]
          if (node.layer !== layerIdx) continue

          if (animate) {
            if (node.fadeDir === 0 && elapsed >= node.mutateAt) {
              node.fadeDir = -1
            } else if (node.fadeDir === -1) {
              node.fade -= dt * 2.0
              if (node.fade <= 0.12) {
                node.fade = 0.12
                node.fadeDir = 1
                if (node.layer === 0) node.char = pickFrom(FAR_POOL, mutateRand)
                else if (node.layer === 2) node.char = pickFrom(ACCENT_POOL, mutateRand)
                else node.char = pickFrom(MID_POOL, mutateRand)
              }
            } else if (node.fadeDir === 1) {
              node.fade += dt * 1.6
              if (node.fade >= 1) {
                node.fade = 1
                node.fadeDir = 0
                node.mutateAt = elapsed + 3.4 + mutateRand() * 8.2
              }
            }
          }

          // Continuous curl-like wave drift (zero vertical Matrix rain!)
          const fieldPhase = node.bx * 0.0036 - node.by * 0.0024 + elapsed * 0.42
          const driftX = Math.sin(elapsed * node.driftSpeed + node.phase) * node.driftAmpX + Math.cos(fieldPhase) * 4.5
          const driftY = Math.cos(elapsed * node.driftSpeed * 0.78 + node.phase * 1.1) * node.driftAmpY + Math.sin(fieldPhase) * 3.5
          const crest = 0.68 + 0.32 * Math.sin(fieldPhase * 1.15)

          let targetOx = 0
          let targetOy = 0
          let lift = 0

          // Dual-zone cursor interaction (outer attraction + inner liquid-lens repulsion)
          if (animate && smoothedPointer.presence > 0.02) {
            const dx = node.bx + driftX - smoothedPointer.x
            const dy = node.by + driftY - smoothedPointer.y
            const force = computeDualZoneForce(dx, dy, INNER_RADIUS, OUTER_RADIUS, maxPush * smoothedPointer.presence, 0.28)
            targetOx += force.fx + smoothedPointer.vx * force.lift * 0.85
            targetOy += force.fy + smoothedPointer.vy * force.lift * 0.85
            lift += force.lift
          }

          // Ripple crest deflection
          if (animate && ripples.length > 0) {
            for (let r = 0; r < ripples.length; r += 1) {
              const ring = ripples[r]
              const dx = node.bx - ring.x
              const dy = node.by - ring.y
              const dist = Math.hypot(dx, dy)
              const band = Math.abs(dist - ring.radius)
              if (band < 52 && dist > 1) {
                const progress = ring.radius / ring.maxRadius
                const env = (1 - band / 52) * (1 - progress) * ring.strength
                const inv = 1 / dist
                targetOx += dx * inv * env * maxPush * 1.1
                targetOy += dy * inv * env * maxPush * 1.1
                lift += env
              }
            }
          }

          if (animate) {
            node.vx = (node.vx + (targetOx - node.ox) * 0.12) * 0.81
            node.vy = (node.vy + (targetOy - node.oy) * 0.12) * 0.81
            node.ox += node.vx
            node.oy += node.vy
          }

          const nx = (node.bx - width * 0.5) / (width * 0.55 || 1)
          const ny = (node.by - height * 0.48) / (height * 0.6 || 1)
          const edgeBias = 0.66 + Math.min(1, nx * nx + ny * ny) * 0.36
          const clampedLift = Math.min(1, lift)
          const alpha = Math.min(
            isLight ? 0.46 : 0.72,
            (node.baseAlpha * crest * edgeBias + clampedLift * 0.32) * node.fade * intensity,
          )
          if (alpha < 0.014) continue

          const red = lerpChannel(baseRgb[0], palette.highlightRgb[0], clampedLift)
          const green = lerpChannel(baseRgb[1], palette.highlightRgb[1], clampedLift)
          const blue = lerpChannel(baseRgb[2], palette.highlightRgb[2], clampedLift)

          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`
          ctx.fillText(node.char, node.bx + driftX + node.ox, node.by + driftY + node.oy)
        }
      }

      // 3. Ephemeral character formation & dissolution clusters
      ctx.font = `12px ${FONT_FAMILY}`
      const preferOuter = pathnameRef.current === '/' || intensity <= 0.6
      const fRgb = palette.formationRgb
      for (let i = 0; i < formations.length; i += 1) {
        const f = formations[i]
        const totalDur = f.formDur + f.holdDur + f.dissolveDur
        if (animate) {
          f.age += dt
          if (f.age >= totalDur) {
            formations[i] = spawnFormation(width, height, formRand, preferOuter, isMobile)
            continue
          }
        }
        const progress = animate ? f.age : f.formDur + f.holdDur * 0.4
        const len = f.text.length
        const charStep = 9.2
        const startX = f.x - (len * charStep) / 2

        for (let c = 0; c < len; c += 1) {
          const ch = f.text[c]
          if (ch === ' ') continue
          const stagger = (c / Math.max(1, len)) * 0.48
          let alphaEnv = 1
          let dissolveOffsetY = 0
          let dissolveOffsetX = 0

          if (progress < f.formDur) {
            const p = Math.max(0, Math.min(1, (progress - stagger) / (f.formDur - 0.35)))
            alphaEnv = p * p * (3 - 2 * p)
            dissolveOffsetY = (1 - alphaEnv) * 10
          } else if (progress > f.formDur + f.holdDur) {
            const p = Math.max(0, Math.min(1, (progress - f.formDur - f.holdDur - stagger * 0.5) / (f.dissolveDur - 0.25)))
            alphaEnv = 1 - p * p
            dissolveOffsetX = p * f.driftX * (c % 2 === 0 ? 1 : -0.7)
            dissolveOffsetY = -p * 12
          }

          if (alphaEnv < 0.02) continue
          const px = startX + c * charStep + dissolveOffsetX + Math.sin(elapsed * 0.35 + f.seed) * 4
          const py = f.y + dissolveOffsetY + Math.cos(elapsed * 0.3 + f.seed + c * 0.3) * 2.5

          let fx = 0
          let fy = 0
          let lift = 0
          if (animate && smoothedPointer.presence > 0.02) {
            const force = computeDualZoneForce(px - smoothedPointer.x, py - smoothedPointer.y, INNER_RADIUS, OUTER_RADIUS, 20 * smoothedPointer.presence, 0.2)
            fx = force.fx
            fy = force.fy
            lift = force.lift
          }

          const finalAlpha = Math.min(0.62, (0.24 + lift * 0.28) * alphaEnv * intensity)
          if (finalAlpha < 0.015) continue
          ctx.fillStyle = `rgba(${fRgb[0]}, ${fRgb[1]}, ${fRgb[2]}, ${finalAlpha.toFixed(3)})`
          ctx.fillText(ch, px + fx, py + fy)
        }
      }

      // 4. Organic un-connected drifting micro-particles (zero mesh/lines!)
      for (let i = 0; i < particles.length; i += 1) {
        const pt = particles[i]
        if (animate) {
          const angle = Math.sin(pt.x * 0.0028 + elapsed * 0.22) * 1.4 + Math.cos(pt.y * 0.003 + elapsed * 0.18) * 1.1
          pt.vx = pt.vx * 0.92 + Math.cos(angle) * pt.speed * dt * 0.28
          pt.vy = pt.vy * 0.92 + Math.sin(angle) * pt.speed * dt * 0.22

          if (smoothedPointer.presence > 0.02) {
            const force = computeDualZoneForce(pt.x - smoothedPointer.x, pt.y - smoothedPointer.y, INNER_RADIUS * 0.9, OUTER_RADIUS * 1.05, 34 * smoothedPointer.presence, 0.35)
            pt.vx += (force.fx + smoothedPointer.vx * force.lift * 0.6) * dt * 2.2
            pt.vy += (force.fy + smoothedPointer.vy * force.lift * 0.6) * dt * 2.2
          }

          pt.x += pt.vx + dt * 5.5
          pt.y += pt.vy + Math.sin(elapsed * 0.6 + pt.phase) * dt * 4

          if (pt.x > width + 18) pt.x = -18
          if (pt.x < -18) pt.x = width + 18
          if (pt.y > height + 18) pt.y = -18
          if (pt.y < -18) pt.y = height + 18
        }

        let lift = 0
        if (animate && smoothedPointer.presence > 0.02) {
          const d = Math.hypot(pt.x - smoothedPointer.x, pt.y - smoothedPointer.y)
          if (d < OUTER_RADIUS) {
            lift = (1 - d / OUTER_RADIUS) * smoothedPointer.presence
          }
        }

        const pRgb = palette.particleRgb[pt.tone]
        const twinkle = 0.7 + 0.3 * Math.sin(elapsed * 1.3 + pt.phase)
        const pAlpha = Math.min(isLight ? 0.55 : 0.75, (pt.alpha * twinkle + lift * 0.35) * intensity)
        if (pAlpha < 0.02) continue

        ctx.fillStyle = `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, ${pAlpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, pt.radius + lift * 0.65, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    function stopLoop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    function tick(ts: number) {
      if (document.hidden || reducedMotion) {
        stopLoop()
        return
      }
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000))
      lastTs = ts
      elapsed += dt
      drawFrame(dt, true)
      rafId = window.requestAnimationFrame(tick)
    }

    function startOrDrawStatic() {
      stopLoop()
      if (reducedMotion) {
        drawFrame(0, false)
        return
      }
      if (!document.hidden) {
        lastTs = 0
        rafId = window.requestAnimationFrame(tick)
      }
    }

    function onResize() {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        if (reducedMotion) drawFrame(0, false)
      }, 120)
    }

    function onVisibilityChange() {
      if (document.hidden) stopLoop()
      else startOrDrawStatic()
    }

    function onMotionChange(event: MediaQueryListEvent) {
      reducedMotion = event.matches
      if (reducedMotion) ripplesRef.current = []
      startOrDrawStatic()
    }

    function onCoarseChange(event: MediaQueryListEvent) {
      isTouch = event.matches
    }

    const themeObserver = new MutationObserver(() => {
      isLight = document.documentElement.dataset.theme === 'light'
      if (reducedMotion) drawFrame(0, false)
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    resize()
    startOrDrawStatic()

    document.fonts?.ready.then(() => {
      if (reducedMotion) drawFrame(0, false)
    })

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    motionQuery.addEventListener('change', onMotionChange)
    coarseQuery.addEventListener('change', onCoarseChange)

    return () => {
      stopLoop()
      window.clearTimeout(resizeTimer)
      themeObserver.disconnect()
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      motionQuery.removeEventListener('change', onMotionChange)
      coarseQuery.removeEventListener('change', onCoarseChange)
    }
  }, [])

  return (
    <div className="nw-ascii-env" aria-hidden="true">
      <div className="nw-ambient-wash" />
      <canvas ref={canvasRef} className="nw-ascii-canvas" />
    </div>
  )
}

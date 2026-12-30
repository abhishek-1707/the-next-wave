import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import {
  computeDualZoneForce,
  getAtmosphereIntensity,
  project3DPoint,
  smoothFactor,
  type Camera3DState,
} from './atmosphereConfig'
import { usePointerPosition, usePointerRipple } from './PointerGlassProvider'

type DepthBand = 0 | 1 | 2 // 0 = far background, 1 = middle, 2 = foreground

type AsciiElement3D = {
  x: number
  y: number
  z: number
  zSpeed: number
  driftSpeed: number
  driftAmpX: number
  driftAmpY: number
  phase: number
  band: DepthBand
  kind: 'symbol' | 'binary' | 'keyword' | 'fragment'
  text: string
  baseAlpha: number
  baseFontPx: number
  ox: number
  oy: number
  vx: number
  vy: number
  rot: number
  vRot: number
  scaleBoost: number
  mutateAt: number
  fadeDir: 0 | -1 | 1
  fade: number
}

type Particle3D = {
  x: number
  y: number
  z: number
  zSpeed: number
  phase: number
  driftAmp: number
  driftSpeed: number
  radius: number
  alpha: number
  kind: 'dust' | 'glow' | 'cluster'
  tone: 0 | 1 | 2
  ox: number
  oy: number
  vx: number
  vy: number
}

type RippleRing = {
  x: number
  y: number
  radius: number
  maxRadius: number
  strength: number
}

const SYMBOLS = ['{', '}', '[', ']', '(', ')', '<', '>', '/', '\\', ';', ':', '=>', '===', '!=', '+', '-', '*'] as const
const BINARY = ['01', '10', '001', '101', '1101'] as const
const KEYWORDS = [
  'const',
  'function',
  'return',
  'import',
  'export',
  'class',
  'async',
  'await',
  'if',
  'else',
  'while',
  'for',
  'let',
  'var',
] as const
const FRAGMENTS = [
  'const wave = true;',
  'function create()',
  'return innovation;',
  'import { future }',
  'while (learning)',
] as const

const Z_NEAR = 180
const Z_FAR = 1480
const Z_MID_START = 460
const Z_BG_START = 930
const FOCAL_LENGTH = 620
const FONT_FAMILY = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
const FONT_BUCKETS = [9, 11, 12.5, 14.5, 17] as const
const FONT_STRINGS = FONT_BUCKETS.map((sz) => `400 ${sz}px ${FONT_FAMILY}`)
const FONT_STRINGS_MED = FONT_BUCKETS.map((sz) => `500 ${sz}px ${FONT_FAMILY}`)

function pickFontBucket(size: number): number {
  if (size < 10) return 0
  if (size < 11.75) return 1
  if (size < 13.5) return 2
  if (size < 15.75) return 3
  return 4
}

const MAX_RIPPLES = 4
const INNER_RADIUS = 138
const OUTER_RADIUS = 290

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

function pickTextForKind(kind: AsciiElement3D['kind'], rand: () => number): string {
  if (kind === 'binary') return pickFrom(BINARY, rand)
  if (kind === 'keyword') return pickFrom(KEYWORDS, rand)
  if (kind === 'fragment') return pickFrom(FRAGMENTS, rand)
  return pickFrom(SYMBOLS, rand)
}

function buildAsciiElements(width: number, height: number, isMobile: boolean): AsciiElement3D[] {
  const count = isMobile ? 54 : 158
  const rand = seededRandom(20261231 ^ (Math.round(width) * 19) ^ (Math.round(height) * 37))
  const list: AsciiElement3D[] = []

  // World-space lateral bounds scaled generously for perspective frustum at Z_FAR
  const spanScale = 1.15

  for (let i = 0; i < count; i += 1) {
    const bandRoll = rand()
    let band: DepthBand
    let z: number
    let baseAlpha: number
    let baseFontPx: number
    let zSpeed: number
    let driftAmpX: number
    let driftAmpY: number

    if (bandRoll < 0.56) {
      band = 0
      z = Z_BG_START + rand() * (Z_FAR - Z_BG_START)
      baseAlpha = isMobile ? 0.09 + rand() * 0.06 : 0.09 + rand() * 0.08
      baseFontPx = 12
      zSpeed = 5 + rand() * 6
      driftAmpX = 12
      driftAmpY = 9
    } else if (bandRoll < 0.88) {
      band = 1
      z = Z_MID_START + rand() * (Z_BG_START - Z_MID_START)
      baseAlpha = isMobile ? 0.14 + rand() * 0.09 : 0.15 + rand() * 0.11
      baseFontPx = 13
      zSpeed = 9 + rand() * 9
      driftAmpX = 16
      driftAmpY = 12
    } else {
      band = 2
      z = Z_NEAR + 50 + rand() * (Z_MID_START - Z_NEAR - 50)
      baseAlpha = isMobile ? 0.12 + rand() * 0.06 : 0.18 + rand() * 0.11
      baseFontPx = 12.5
      zSpeed = 12 + rand() * 10
      driftAmpX = 18
      driftAmpY = 13
    }

    // Diverse organic kind mix (keep fragments fewer in foreground so reading stays calm)
    const kindRoll = rand()
    let kind: AsciiElement3D['kind']
    if (band === 2) {
      kind = kindRoll > 0.72 ? 'keyword' : kindRoll > 0.45 ? 'binary' : 'symbol'
    } else if (kindRoll > 0.86) {
      kind = 'fragment'
    } else if (kindRoll > 0.62) {
      kind = 'keyword'
    } else if (kindRoll > 0.36) {
      kind = 'binary'
    } else {
      kind = 'symbol'
    }

    // Golden-angle scatter multiplied by depth frustum width prevents grid-like alignment
    const frustumScale = z / FOCAL_LENGTH
    const halfWorldW = width * 0.56 * spanScale * frustumScale
    const halfWorldH = height * 0.56 * spanScale * frustumScale
    const angle = i * 2.3999632 + rand() * 0.7
    const radial = 0.22 + 0.78 * Math.sqrt(rand())
    const x = Math.cos(angle) * halfWorldW * radial
    const y = Math.sin(angle) * halfWorldH * radial

    list.push({
      x,
      y,
      z,
      zSpeed,
      driftSpeed: 0.14 + rand() * 0.22,
      driftAmpX,
      driftAmpY,
      phase: rand() * Math.PI * 2,
      band,
      kind,
      text: pickTextForKind(kind, rand),
      baseAlpha,
      baseFontPx,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      vRot: 0,
      scaleBoost: 0,
      // Rare calm replacement cycle (14s–32s) for high visual stability
      mutateAt: 14 + rand() * 18,
      fadeDir: 0,
      fade: 1,
    })
  }

  return list
}

function buildParticles3D(width: number, height: number, isMobile: boolean): Particle3D[] {
  const rand = seededRandom(884422 ^ (Math.round(width) * 13) ^ (Math.round(height) * 29))
  const list: Particle3D[] = []

  const dustCount = isMobile ? 42 : 98
  const glowCount = isMobile ? 16 : 52
  const clusterCount = isMobile ? 1 : 4
  const perCluster = isMobile ? 7 : 9

  for (let i = 0; i < dustCount; i += 1) {
    const z = Z_NEAR + 120 + rand() * (Z_FAR - Z_NEAR - 120)
    const frustumScale = z / FOCAL_LENGTH
    list.push({
      x: (rand() - 0.5) * width * 1.25 * frustumScale,
      y: (rand() - 0.5) * height * 1.25 * frustumScale,
      z,
      zSpeed: 4 + rand() * 8,
      phase: rand() * Math.PI * 2,
      driftAmp: 10 + rand() * 14,
      driftSpeed: 0.12 + rand() * 0.18,
      radius: 0.7 + rand() * 0.9,
      alpha: 0.14 + rand() * 0.22,
      kind: 'dust',
      tone: rand() > 0.55 ? 1 : 0,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
    })
  }

  for (let i = 0; i < glowCount; i += 1) {
    const z = Z_NEAR + 40 + rand() * (Z_FAR - Z_NEAR - 160)
    const frustumScale = z / FOCAL_LENGTH
    list.push({
      x: (rand() - 0.5) * width * 1.18 * frustumScale,
      y: (rand() - 0.5) * height * 1.18 * frustumScale,
      z,
      zSpeed: 7 + rand() * 11,
      phase: rand() * Math.PI * 2,
      driftAmp: 12 + rand() * 16,
      driftSpeed: 0.15 + rand() * 0.22,
      radius: 1.5 + rand() * 2.2,
      alpha: 0.2 + rand() * 0.3,
      kind: 'glow',
      tone: rand() > 0.65 ? 2 : rand() > 0.25 ? 1 : 0,
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
    })
  }

  // Occasional soft localized 3D particle clusters drifting together
  for (let c = 0; c < clusterCount; c += 1) {
    const cz = Z_MID_START + rand() * (Z_FAR - Z_MID_START - 120)
    const fs = cz / FOCAL_LENGTH
    const cx = (rand() - 0.5) * width * 0.85 * fs
    const cy = (rand() - 0.5) * height * 0.72 * fs
    const baseSpeed = 5 + rand() * 6

    for (let k = 0; k < perCluster; k += 1) {
      const a = rand() * Math.PI * 2
      const r = 18 + rand() * 110 * fs
      list.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r * 0.72,
        z: cz + (rand() - 0.5) * 140,
        zSpeed: baseSpeed + (rand() - 0.5) * 1.6,
        phase: rand() * Math.PI * 2,
        driftAmp: 9 + rand() * 9,
        driftSpeed: 0.14 + rand() * 0.1,
        radius: 1.0 + rand() * 1.8,
        alpha: 0.18 + rand() * 0.26,
        kind: 'cluster',
        tone: k % 3 === 0 ? 2 : 1,
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
      })
    }
  }

  return list
}

function createGlowSprite(rgb: readonly [number, number, number], blurFactor: number): HTMLCanvasElement {
  const size = 64
  const sprite = document.createElement('canvas')
  sprite.width = size
  sprite.height = size
  const sctx = sprite.getContext('2d')
  if (sctx) {
    const half = size / 2
    const g = sctx.createRadialGradient(half, half, 0, half, half, half)
    const coreStop = Math.max(0.06, 0.22 - blurFactor * 0.1)
    g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1)`)
    g.addColorStop(coreStop, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${0.62 - blurFactor * 0.2})`)
    g.addColorStop(0.56, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`)
    g.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`)
    sctx.fillStyle = g
    sctx.fillRect(0, 0, size, size)
  }
  return sprite
}

function getPalette(isLight: boolean) {
  if (isLight) {
    return {
      currentA: [2, 132, 199] as const,
      currentB: [56, 189, 248] as const,
      currentC: [3, 105, 161] as const,
      currentAlpha: 0.085,
      glowInner: 'rgba(2, 132, 199, 0.08)',
      glowMid: 'rgba(56, 189, 248, 0.025)',
      bandRgb: [
        [71, 85, 105],
        [51, 65, 85],
        [2, 132, 199],
      ] as const,
      particleSpritesRgb: [
        [56, 189, 248],
        [2, 132, 199],
        [15, 23, 42],
      ] as const,
      highlightRgb: [3, 105, 161] as const,
      rippleStroke: '2, 132, 199',
    }
  }
  return {
    currentA: [3, 105, 161] as const,
    currentB: [14, 165, 233] as const,
    currentC: [56, 189, 248] as const,
    currentAlpha: 0.145,
    glowInner: 'rgba(56, 189, 248, 0.095)',
    glowMid: 'rgba(14, 165, 233, 0.03)',
    bandRgb: [
      [125, 148, 178],
      [184, 205, 226],
      [56, 189, 248],
    ] as const,
    particleSpritesRgb: [
      [56, 189, 248],
      [125, 211, 252],
      [186, 230, 253],
    ] as const,
    highlightRgb: [125, 211, 252] as const,
    rippleStroke: '56, 189, 248',
  }
}

/**
 * Persistent 3D-projected "Living Digital Atmosphere" canvas mounted once
 * outside key={location.pathname}. Features real Z-depth frustum projection,
 * gentle pointer-driven camera parallax, pre-rendered DoF glow sprites,
 * rich programming glyphs/keywords/fragments, flowing light currents,
 * dual-zone cursor physics, and frame-rate independent easing.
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
      radius: 12,
      maxRadius: event.pointerType === 'mouse' ? 390 : 270,
      strength: event.pointerType === 'mouse' ? 1 : 0.78,
    })
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    // Reusable low-res offscreen canvas for silky volumetric light currents
    const flowCanvas = document.createElement('canvas')
    const flowCtx = flowCanvas.getContext('2d', { alpha: true })

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const coarseQuery = window.matchMedia('(pointer: coarse)')
    let reducedMotion = motionQuery.matches
    let isTouch = coarseQuery.matches
    let isLight = document.documentElement.dataset.theme === 'light'
    let width = window.innerWidth
    let height = window.innerHeight
    let halfW = width / 2
    let halfH = height / 2
    let isMobile = width < 768
    let dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    let flowScale = 0.42
    let flowW = 480
    let flowH = 300

    let elements: AsciiElement3D[] = []
    let particles: Particle3D[] = []
    let sharpSprites: HTMLCanvasElement[] = []
    let bokehSprites: HTMLCanvasElement[] = []
    let drawOrder: { type: 'p' | 'e'; idx: number; z: number }[] = []

    const cam: Camera3DState = { x: 0, y: 0, yaw: 0, pitch: 0, focalLength: FOCAL_LENGTH }
    const smoothedPointer = { x: width * 0.62, y: height * 0.38, vx: 0, vy: 0, presence: 0 }
    let intensity = getAtmosphereIntensity(pathnameRef.current)
    let elapsed = 0
    let lastTs = 0
    let lastFlowTime = -999
    let rafId = 0
    let resizeTimer = 0
    const mutateRand = seededRandom(551199)

    let disposed = false
    let palette = getPalette(isLight)

    function rebuildSprites() {
      palette = getPalette(isLight)
      sharpSprites = palette.particleSpritesRgb.map((rgb) => createGlowSprite(rgb, 0.1))
      bokehSprites = palette.particleSpritesRgb.map((rgb) => createGlowSprite(rgb, 0.9))
    }

    function resize() {
      width = window.innerWidth
      height = window.innerHeight
      halfW = width / 2
      halfH = height / 2
      isMobile = width < 768
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      flowScale = isMobile ? 0.24 : 0.34
      flowW = Math.max(140, Math.round(width * flowScale))
      flowH = Math.max(90, Math.round(height * flowScale))

      if (!canvas || !ctx) return
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'low'

      flowCanvas.width = flowW
      flowCanvas.height = flowH

      elements = buildAsciiElements(width, height, isMobile)
      particles = buildParticles3D(width, height, isMobile)
      lastFlowTime = -999
      drawOrder = new Array(particles.length + elements.length)
      for (let i = 0; i < particles.length; i += 1) {
        drawOrder[i] = { type: 'p', idx: i, z: particles[i].z }
      }
      for (let i = 0; i < elements.length; i += 1) {
        drawOrder[particles.length + i] = { type: 'e', idx: i, z: elements[i].z }
      }
    }

    function drawFlowingCurrents(palette: ReturnType<typeof getPalette>, time: number, envIntensity: number) {
      if (!flowCtx || !ctx) return
      // Currents glide gently over many seconds; refresh offscreen buffer at ~24-30Hz for huge CPU savings
      if (time - lastFlowTime >= 0.038 || lastFlowTime < 0) {
        lastFlowTime = time
        flowCtx.clearRect(0, 0, flowW, flowH)

        const prevOp = flowCtx.globalCompositeOperation
        flowCtx.globalCompositeOperation = isLight ? 'source-over' : 'lighter'

        const camShiftY = cam.y * 0.25 * flowScale
        const ribbons = [
          { yFrac: 0.24, amp: 0.14, speed: 0.2, phase: 0.2, thickness: 0.46, rgb: palette.currentA, alpha: palette.currentAlpha },
          { yFrac: 0.56, amp: 0.17, speed: -0.16, phase: 2.1, thickness: 0.52, rgb: palette.currentB, alpha: palette.currentAlpha * 0.72 },
          { yFrac: 0.79, amp: 0.12, speed: 0.14, phase: 4.3, thickness: 0.4, rgb: palette.currentA, alpha: palette.currentAlpha * 0.8 },
          { yFrac: 0.37, amp: 0.15, speed: 0.25, phase: 1.4, thickness: 0.3, rgb: palette.currentC, alpha: palette.currentAlpha * 0.45 },
        ]

        const cursorFx = smoothedPointer.x * flowScale
        const cursorFy = smoothedPointer.y * flowScale

        for (let i = 0; i < ribbons.length; i += 1) {
          const rb = ribbons[i]
          const baseY = flowH * rb.yFrac - camShiftY
          const amp = flowH * rb.amp
          const shift = Math.sin(time * rb.speed + rb.phase)
          const c1x = flowW * (0.28 + 0.08 * Math.cos(time * 0.16 + rb.phase))
          const c1y = baseY + Math.sin(time * rb.speed * 1.05 + rb.phase) * amp
          const c2x = flowW * (0.72 - 0.08 * Math.sin(time * 0.12 + rb.phase))
          const c2y = baseY - Math.cos(time * rb.speed * 0.88 + rb.phase * 1.2) * amp
          const startY = baseY + shift * amp * 0.45
          const endY = baseY - shift * amp * 0.4

          const warp =
            smoothedPointer.presence > 0.02
              ? Math.max(-1, Math.min(1, (cursorFy - baseY) / (flowH * 0.5))) * 12 * smoothedPointer.presence
              : 0

          const grad = flowCtx.createLinearGradient(0, startY, flowW, endY)
          const peak = (rb.alpha * envIntensity).toFixed(3)
          grad.addColorStop(0, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, 0)`)
          grad.addColorStop(0.28, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, ${peak})`)
          grad.addColorStop(0.7, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, ${(rb.alpha * envIntensity * 0.85).toFixed(3)})`)
          grad.addColorStop(1, `rgba(${rb.rgb[0]}, ${rb.rgb[1]}, ${rb.rgb[2]}, 0)`)

          const coreWidth = flowH * rb.thickness
          flowCtx.strokeStyle = grad
          flowCtx.lineCap = 'round'

          flowCtx.globalAlpha = 0.16
          flowCtx.lineWidth = coreWidth * 2.1
          flowCtx.beginPath()
          flowCtx.moveTo(-flowW * 0.12, startY)
          flowCtx.bezierCurveTo(c1x, c1y + warp, c2x, c2y - warp * 0.55, flowW * 1.12, endY)
          flowCtx.stroke()

          flowCtx.globalAlpha = 0.34
          flowCtx.lineWidth = coreWidth * 0.9
          flowCtx.beginPath()
          flowCtx.moveTo(-flowW * 0.12, startY)
          flowCtx.bezierCurveTo(c1x, c1y + warp, c2x, c2y - warp * 0.55, flowW * 1.12, endY)
          flowCtx.stroke()
        }

        if (smoothedPointer.presence > 0.02) {
          const pr = Math.max(48, flowW * 0.26)
          const pGrad = flowCtx.createRadialGradient(cursorFx, cursorFy, 0, cursorFx, cursorFy, pr)
          pGrad.addColorStop(0, `rgba(${palette.currentC[0]}, ${palette.currentC[1]}, ${palette.currentC[2]}, ${(0.18 * envIntensity).toFixed(3)})`)
          pGrad.addColorStop(0.55, `rgba(${palette.currentB[0]}, ${palette.currentB[1]}, ${palette.currentB[2]}, ${(0.06 * envIntensity).toFixed(3)})`)
          pGrad.addColorStop(1, 'rgba(0,0,0,0)')
          flowCtx.globalAlpha = smoothedPointer.presence
          flowCtx.fillStyle = pGrad
          flowCtx.beginPath()
          flowCtx.arc(cursorFx, cursorFy, pr, 0, Math.PI * 2)
          flowCtx.fill()
        }

        flowCtx.globalAlpha = 1
        flowCtx.globalCompositeOperation = prevOp
      }
      ctx.drawImage(flowCanvas, 0, 0, width, height)
    }

    function depthEnvelope(z: number): number {
      const nearFade = Math.max(0, Math.min(1, (z - Z_NEAR) / 140))
      const farFade = Math.max(0, Math.min(1, (Z_FAR - z) / 220))
      return nearFade * farFade
    }

    function drawFrame(dt: number, animate: boolean) {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)

      // Smooth frame-rate independent route intensity lerp
      const targetIntensity = getAtmosphereIntensity(pathnameRef.current)
      intensity += (targetIntensity - intensity) * (animate ? smoothFactor(3.2, dt) : 1)

      // Smooth pointer tracking + calm 3D camera parallax
      const target = pointerTargetRef.current
      const pointerEase = animate ? smoothFactor(6.5, dt) : 1
      const camEase = animate ? smoothFactor(2.4, dt) : 1

      if (animate && !isTouch && target.active) {
        const prevX = smoothedPointer.x
        const prevY = smoothedPointer.y
        smoothedPointer.x += (target.x - smoothedPointer.x) * pointerEase
        smoothedPointer.y += (target.y - smoothedPointer.y) * pointerEase
        smoothedPointer.vx = (smoothedPointer.vx + (smoothedPointer.x - prevX)) * 0.72
        smoothedPointer.vy = (smoothedPointer.vy + (smoothedPointer.y - prevY)) * 0.72
        smoothedPointer.presence += (1 - smoothedPointer.presence) * smoothFactor(5, dt)
      } else {
        smoothedPointer.vx *= animate ? Math.exp(-8 * dt) : 0
        smoothedPointer.vy *= animate ? Math.exp(-8 * dt) : 0
        smoothedPointer.presence *= animate ? Math.exp(-3.2 * dt) : 0
      }

      const normPx = smoothedPointer.presence > 0.01 ? (smoothedPointer.x / width - 0.5) * 2 * smoothedPointer.presence : 0
      const normPy = smoothedPointer.presence > 0.01 ? (smoothedPointer.y / height - 0.5) * 2 * smoothedPointer.presence : 0
      const idleX = Math.sin(elapsed * 0.14) * 14
      const idleY = Math.cos(elapsed * 0.11) * 9

      const targetCamX = normPx * 38 + idleX
      const targetCamY = normPy * 24 + idleY
      const targetYaw = normPx * 0.036
      const targetPitch = -normPy * 0.022

      cam.x += (targetCamX - cam.x) * camEase
      cam.y += (targetCamY - cam.y) * camEase
      cam.yaw += (targetYaw - cam.yaw) * camEase
      cam.pitch += (targetPitch - cam.pitch) * camEase

      // 0. Volumetric flowing light currents
      drawFlowingCurrents(palette, elapsed, intensity)

      // Soft localized cursor illumination field
      if (animate && smoothedPointer.presence > 0.02) {
        const gRadius = 260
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

      // Advance click ripples
      const ripples = ripplesRef.current
      if (animate) {
        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const ring = ripples[i]
          ring.radius += dt * 310
          if (ring.radius >= ring.maxRadius) {
            ripples.splice(i, 1)
          } else {
            const p = ring.radius / ring.maxRadius
            const ringAlpha = (1 - p) * (1 - p) * 0.14 * ring.strength * Math.max(0.5, intensity)
            ctx.strokeStyle = `rgba(${palette.rippleStroke}, ${ringAlpha.toFixed(3)})`
            ctx.lineWidth = 1.15
            ctx.beginPath()
            ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2)
            ctx.stroke()
          }
        }
      }

      // Reuse pre-allocated drawOrder buffer (zero per-frame GC allocation)
      const springK = animate ? smoothFactor(5.5, dt) : 0
      const springDamp = animate ? Math.exp(-6.2 * dt) : 0
      let orderIdx = 0

      // Update world positions gently in 3D space
      for (let i = 0; i < particles.length; i += 1) {
        const pt = particles[i]
        if (animate) {
          pt.z -= pt.zSpeed * dt
          if (pt.z <= Z_NEAR) {
            pt.z = Z_FAR - 40
            const fs = pt.z / FOCAL_LENGTH
            pt.x = Math.max(-width * 0.72 * fs, Math.min(width * 0.72 * fs, pt.x * (Z_FAR / Z_NEAR) * 0.25))
            pt.y = Math.max(-height * 0.72 * fs, Math.min(height * 0.72 * fs, pt.y * (Z_FAR / Z_NEAR) * 0.25))
          }
        }
        const slot = drawOrder[orderIdx++]
        slot.type = 'p'
        slot.idx = i
        slot.z = pt.z
      }

      for (let i = 0; i < elements.length; i += 1) {
        const el = elements[i]
        if (animate) {
          el.z -= el.zSpeed * dt
          if (el.z <= Z_NEAR) {
            el.z = Z_FAR - 20
            el.ox = 0
            el.oy = 0
            el.vx = 0
            el.vy = 0
            el.rot = 0
            el.vRot = 0
          }

          // Rare calm replacement cycle (no flickering)
          if (el.fadeDir === 0 && elapsed >= el.mutateAt) {
            el.fadeDir = -1
          } else if (el.fadeDir === -1) {
            el.fade -= dt * 0.85
            if (el.fade <= 0.1) {
              el.fade = 0.1
              el.fadeDir = 1
              el.text = pickTextForKind(el.kind, mutateRand)
            }
          } else if (el.fadeDir === 1) {
            el.fade += dt * 0.75
            if (el.fade >= 1) {
              el.fade = 1
              el.fadeDir = 0
              el.mutateAt = elapsed + 16 + mutateRand() * 20
            }
          }
        }
        const slot = drawOrder[orderIdx++]
        slot.type = 'e'
        slot.idx = i
        slot.z = el.z
      }

      drawOrder.sort((a, b) => b.z - a.z)
      let activeFontKey = -1

      for (let k = 0; k < drawOrder.length; k += 1) {
        const entry = drawOrder[k]

        if (entry.type === 'p') {
          const pt = particles[entry.idx]
          const wx = pt.x + Math.sin(elapsed * pt.driftSpeed + pt.phase) * pt.driftAmp
          const wy = pt.y + Math.cos(elapsed * pt.driftSpeed * 0.82 + pt.phase * 1.1) * pt.driftAmp * 0.72
          const proj = project3DPoint(wx, wy, pt.z, cam, halfW, halfH)
          if (!proj.visible) continue

          let targetOx = 0
          let targetOy = 0
          let lift = 0

          if (animate && smoothedPointer.presence > 0.02) {
            const force = computeDualZoneForce(
              proj.sx - smoothedPointer.x,
              proj.sy - smoothedPointer.y,
              INNER_RADIUS * 0.92,
              OUTER_RADIUS,
              26 * smoothedPointer.presence * Math.min(1.4, proj.scale),
              0.28,
            )
            targetOx += force.fx + smoothedPointer.vx * force.lift * 0.65
            targetOy += force.fy + smoothedPointer.vy * force.lift * 0.65
            lift += force.lift
          }

          if (animate && ripples.length > 0) {
            for (let r = 0; r < ripples.length; r += 1) {
              const ring = ripples[r]
              const dx = proj.sx - ring.x
              const dy = proj.sy - ring.y
              const dist = Math.hypot(dx, dy)
              const band = Math.abs(dist - ring.radius)
              if (band < 56 && dist > 1) {
                const progress = ring.radius / ring.maxRadius
                const env = (1 - band / 56) * (1 - progress) * ring.strength
                targetOx += (dx / dist) * env * 28 * Math.min(1.4, proj.scale)
                targetOy += (dy / dist) * env * 28 * Math.min(1.4, proj.scale)
                lift += env * 0.9
              }
            }
          }

          if (animate) {
            pt.vx = (pt.vx + (targetOx - pt.ox) * springK) * springDamp
            pt.vy = (pt.vy + (targetOy - pt.oy) * springK) * springDamp
            pt.ox += pt.vx
            pt.oy += pt.vy
          }

          const finalX = proj.sx + pt.ox
          const finalY = proj.sy + pt.oy
          if (finalX < -30 || finalX > width + 30 || finalY < -30 || finalY > height + 30) continue

          const zEnv = depthEnvelope(pt.z)
          const twinkle = 0.8 + 0.2 * Math.sin(elapsed * 0.9 + pt.phase)
          const clampedLift = Math.min(1, lift)
          const pAlpha = Math.min(
            isLight ? 0.56 : 0.78,
            (pt.alpha * twinkle * zEnv + clampedLift * 0.28) * intensity,
          )
          if (pAlpha < 0.015) continue

          const spriteSize = (pt.radius * proj.scale * (pt.kind === 'dust' ? 2.4 : 4.6)) + clampedLift * 3.2
          const useBokeh = pt.z < 360 || pt.z > 1220
          const sprite = (useBokeh ? bokehSprites : sharpSprites)[pt.tone]
          ctx.globalAlpha = pAlpha
          ctx.drawImage(sprite, finalX - spriteSize / 2, finalY - spriteSize / 2, spriteSize, spriteSize)
        } else {
          const el = elements[entry.idx]
          const wx = el.x + Math.sin(elapsed * el.driftSpeed + el.phase) * el.driftAmpX
          const wy = el.y + Math.cos(elapsed * el.driftSpeed * 0.78 + el.phase * 1.15) * el.driftAmpY
          const proj = project3DPoint(wx, wy, el.z, cam, halfW, halfH)
          if (!proj.visible) continue

          let targetOx = 0
          let targetOy = 0
          let targetRot = Math.sin(elapsed * 0.22 + el.phase) * 0.025
          let lift = 0

          if (animate && smoothedPointer.presence > 0.02) {
            const dx = proj.sx - smoothedPointer.x
            const dy = proj.sy - smoothedPointer.y
            const force = computeDualZoneForce(
              dx,
              dy,
              INNER_RADIUS,
              OUTER_RADIUS,
              22 * smoothedPointer.presence * Math.min(1.35, proj.scale),
              0.24,
            )
            targetOx += force.fx + smoothedPointer.vx * force.lift * 0.65
            targetOy += force.fy + smoothedPointer.vy * force.lift * 0.65
            targetRot += (dx / OUTER_RADIUS) * force.lift * 0.14
            lift += force.lift
          }

          if (animate && ripples.length > 0) {
            for (let r = 0; r < ripples.length; r += 1) {
              const ring = ripples[r]
              const dx = proj.sx - ring.x
              const dy = proj.sy - ring.y
              const dist = Math.hypot(dx, dy)
              const band = Math.abs(dist - ring.radius)
              if (band < 58 && dist > 1) {
                const progress = ring.radius / ring.maxRadius
                const env = (1 - band / 58) * (1 - progress) * ring.strength
                targetOx += (dx / dist) * env * 22 * Math.min(1.35, proj.scale)
                targetOy += (dy / dist) * env * 22 * Math.min(1.35, proj.scale)
                targetRot += env * 0.12 * (el.phase > Math.PI ? 1 : -1)
                lift += env * 0.85
              }
            }
          }

          if (animate) {
            el.vx = (el.vx + (targetOx - el.ox) * springK) * springDamp
            el.vy = (el.vy + (targetOy - el.oy) * springK) * springDamp
            el.ox += el.vx
            el.oy += el.vy
            el.vRot = (el.vRot + (targetRot - el.rot) * springK) * springDamp
            el.rot += el.vRot
            el.scaleBoost += (lift * 0.12 - el.scaleBoost) * smoothFactor(5, dt)
          }

          const finalX = proj.sx + el.ox
          const finalY = proj.sy + el.oy
          if (finalX < -160 || finalX > width + 160 || finalY < -50 || finalY > height + 50) continue

          // Gentle radial reading-comfort attenuation toward screen center
          const nx = (finalX - halfW) / (halfW || 1)
          const ny = (finalY - halfH) / (halfH || 1)
          const edgeBias = 0.64 + Math.min(1, nx * nx + ny * ny) * 0.42

          const zEnv = depthEnvelope(el.z)
          const clampedLift = Math.min(1, lift)
          const baseRgb = palette.bandRgb[el.band]
          const r = lerpChannel(baseRgb[0], palette.highlightRgb[0], clampedLift)
          const g = lerpChannel(baseRgb[1], palette.highlightRgb[1], clampedLift)
          const b = lerpChannel(baseRgb[2], palette.highlightRgb[2], clampedLift)

          const rawFontSize = Math.max(8, Math.min(20, el.baseFontPx * proj.scale * (1 + el.scaleBoost)))
          const finalAlpha = Math.min(
            isLight ? 0.44 : 0.62,
            (el.baseAlpha * edgeBias * zEnv + clampedLift * 0.24) * el.fade * intensity,
          )
          if (finalAlpha < 0.014) continue

          const bucket = pickFontBucket(rawFontSize)
          const isMed = el.kind === 'symbol' && el.band === 2
          const fontKey = isMed ? bucket + 10 : bucket
          if (fontKey !== activeFontKey) {
            ctx.font = isMed ? FONT_STRINGS_MED[bucket] : FONT_STRINGS[bucket]
            activeFontKey = fontKey
          }

          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`
          const needsRotate = Math.abs(el.rot) > 0.012
          if (needsRotate) {
            ctx.save()
            ctx.translate(finalX, finalY)
            ctx.rotate(el.rot)
            ctx.globalAlpha = finalAlpha
            ctx.fillText(el.text, 0, 0)
            ctx.restore()
          } else {
            // Ultra-subtle shallow-DoF edge softening only on very close foreground elements
            if (el.z < 245 && intensity > 0.65) {
              ctx.globalAlpha = finalAlpha * 0.16
              ctx.fillText(el.text, finalX + 0.45, finalY)
            }
            ctx.globalAlpha = finalAlpha
            ctx.fillText(el.text, finalX, finalY)
          }
        }
      }

      ctx.globalAlpha = 1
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
      const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000))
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
      lastFlowTime = -999
      rebuildSprites()
      if (reducedMotion) drawFrame(0, false)
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    rebuildSprites()
    resize()
    startOrDrawStatic()

    document.fonts?.ready.then(() => {
      if (!disposed && reducedMotion) drawFrame(0, false)
    })

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    motionQuery.addEventListener('change', onMotionChange)
    coarseQuery.addEventListener('change', onCoarseChange)

    return () => {
      disposed = true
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

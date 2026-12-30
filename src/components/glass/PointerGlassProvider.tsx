import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { computeLocalPointerMetrics } from './glassMath'

export type PointerRippleEvent = {
  x: number
  y: number
  pointerType: string
}

export type PointerMoveSample = {
  x: number
  y: number
  active: boolean
}

type RippleListener = (event: PointerRippleEvent) => void
type PointerListener = (sample: PointerMoveSample) => void

type PointerGlassContextValue = {
  subscribeRipple: (listener: RippleListener) => () => void
  subscribePointer: (listener: PointerListener) => () => void
}

const PointerGlassContext = createContext<PointerGlassContextValue | null>(null)

function clearGlassElement(el: HTMLElement | null) {
  if (!el) return
  el.removeAttribute('data-glass-active')
  el.style.removeProperty('--gx')
  el.style.removeProperty('--gy')
  el.style.removeProperty('--gtilt-x')
  el.style.removeProperty('--gtilt-y')
}

export function PointerGlassProvider({ children }: { children: ReactNode }) {
  const rippleListenersRef = useRef<Set<RippleListener>>(new Set())
  const pointerListenersRef = useRef<Set<PointerListener>>(new Set())

  const subscribeRipple = useCallback((listener: RippleListener) => {
    rippleListenersRef.current.add(listener)
    return () => {
      rippleListenersRef.current.delete(listener)
    }
  }, [])

  const subscribePointer = useCallback((listener: PointerListener) => {
    pointerListenersRef.current.add(listener)
    return () => {
      pointerListenersRef.current.delete(listener)
    }
  }, [])

  const value = useMemo<PointerGlassContextValue>(
    () => ({ subscribeRipple, subscribePointer }),
    [subscribePointer, subscribeRipple],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return

    const root = document.documentElement
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionQuery.matches
    let rafId = 0
    let lastX = -9999
    let lastY = -9999
    let pointerActive = false
    let activeEl: HTMLElement | null = null
    let activeRect: DOMRect | null = null
    let rectDirty = true

    function invalidateRect() {
      rectDirty = true
    }

    function notifyPointer(x: number, y: number, active: boolean) {
      pointerListenersRef.current.forEach((listener) => listener({ x, y, active }))
    }

    function flushPointer() {
      rafId = 0
      if (reducedMotion || !pointerActive) return

      const vw = window.innerWidth || 1
      const vh = window.innerHeight || 1
      root.style.setProperty('--nw-px', `${lastX.toFixed(1)}px`)
      root.style.setProperty('--nw-py', `${lastY.toFixed(1)}px`)
      root.style.setProperty('--nw-pnx', (lastX / vw).toFixed(4))
      root.style.setProperty('--nw-pny', (lastY / vh).toFixed(4))

      notifyPointer(lastX, lastY, true)

      const hit = document.elementFromPoint(lastX, lastY)
      const nextEl = hit instanceof Element ? hit.closest<HTMLElement>('[data-glass]') : null

      if (nextEl !== activeEl) {
        clearGlassElement(activeEl)
        activeEl = nextEl
        activeRect = nextEl ? nextEl.getBoundingClientRect() : null
        rectDirty = false
      } else if (activeEl && rectDirty) {
        activeRect = activeEl.getBoundingClientRect()
        rectDirty = false
      }

      if (activeEl && activeRect && activeRect.width > 0 && activeRect.height > 0) {
        const metrics = computeLocalPointerMetrics(lastX, lastY, activeRect)
        activeEl.setAttribute('data-glass-active', 'true')
        activeEl.style.setProperty('--gx', `${metrics.percentX.toFixed(2)}%`)
        activeEl.style.setProperty('--gy', `${metrics.percentY.toFixed(2)}%`)

        if (activeEl.hasAttribute('data-glass-tilt')) {
          activeEl.style.setProperty('--gtilt-x', `${metrics.tiltX.toFixed(2)}deg`)
          activeEl.style.setProperty('--gtilt-y', `${metrics.tiltY.toFixed(2)}deg`)
        }
      }
    }

    function scheduleFlush() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(flushPointer)
      }
    }

    function onPointerMove(event: PointerEvent) {
      if (reducedMotion || event.pointerType !== 'mouse') return
      lastX = event.clientX
      lastY = event.clientY
      pointerActive = true
      scheduleFlush()
    }

    function onPointerLeave() {
      pointerActive = false
      clearGlassElement(activeEl)
      activeEl = null
      activeRect = null
      notifyPointer(-9999, -9999, false)
    }

    function onPointerDown(event: PointerEvent) {
      if (reducedMotion) return
      const payload: PointerRippleEvent = {
        x: event.clientX,
        y: event.clientY,
        pointerType: event.pointerType,
      }
      rippleListenersRef.current.forEach((listener) => listener(payload))
    }

    function onMotionChange(event: MediaQueryListEvent) {
      reducedMotion = event.matches
      if (reducedMotion) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        onPointerLeave()
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        clearGlassElement(activeEl)
        activeEl = null
        activeRect = null
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('scroll', invalidateRect, { passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })
    root.addEventListener('pointerleave', onPointerLeave, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    motionQuery.addEventListener('change', onMotionChange)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      clearGlassElement(activeEl)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', invalidateRect)
      window.removeEventListener('resize', invalidateRect)
      root.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      motionQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  return (
    <PointerGlassContext.Provider value={value}>
      {children}
    </PointerGlassContext.Provider>
  )
}

export function usePointerRipple(listener: RippleListener) {
  const ctx = useContext(PointerGlassContext)
  const listenerRef = useRef(listener)

  useEffect(() => {
    listenerRef.current = listener
  }, [listener])

  useEffect(() => {
    if (!ctx) return
    return ctx.subscribeRipple((event) => listenerRef.current(event))
  }, [ctx])
}

export function usePointerPosition(listener: PointerListener) {
  const ctx = useContext(PointerGlassContext)
  const listenerRef = useRef(listener)

  useEffect(() => {
    listenerRef.current = listener
  }, [listener])

  useEffect(() => {
    if (!ctx) return
    return ctx.subscribePointer((sample) => listenerRef.current(sample))
  }, [ctx])
}

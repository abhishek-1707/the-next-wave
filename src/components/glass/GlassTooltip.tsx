import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { DURATION, EASE_SMOOTH } from '../motion/presets'

type GlassTooltipProps = {
  content: string
  side?: 'top' | 'bottom' | 'left' | 'right'
  delayMs?: number
  className?: string
  children: ReactNode
}

export default function GlassTooltip({
  content,
  side = 'bottom',
  delayMs = 140,
  className = '',
  children,
}: GlassTooltipProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timerRef = useRef<number | null>(null)
  const hoveredRef = useRef(false)
  const focusedRef = useRef(false)

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  function scheduleShow() {
    clearTimer()
    timerRef.current = window.setTimeout(() => setOpen(true), delayMs)
  }

  function maybeHide() {
    if (hoveredRef.current || focusedRef.current) return
    clearTimer()
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        clearTimer()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => () => clearTimer(), [])

  return (
    <span
      className={`nw-glass-tooltip-anchor ${className}`.trim()}
      onMouseEnter={() => { hoveredRef.current = true; scheduleShow() }}
      onMouseLeave={() => { hoveredRef.current = false; maybeHide() }}
      onFocus={() => { focusedRef.current = true; scheduleShow() }}
      onBlur={() => { focusedRef.current = false; maybeHide() }}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            role="tooltip"
            className={`nw-glass-tooltip nw-glass-tooltip-${side}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: DURATION.fast, ease: EASE_SMOOTH }}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

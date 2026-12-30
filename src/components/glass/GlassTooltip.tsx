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

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  function show() {
    clearTimer()
    timerRef.current = window.setTimeout(() => setOpen(true), delayMs)
  }

  function hide() {
    clearTimer()
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => () => clearTimer(), [])

  return (
    <span
      className={`nw-glass-tooltip-anchor ${className}`.trim()}
      aria-describedby={open ? id : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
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

import { useEffect, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { DURATION, EASE_SMOOTH } from '../motion/presets'
import { nextMenuIndex } from './glassMath'

type GlassDropdownProps = {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  align?: 'start' | 'end'
  ariaLabel?: string
  className?: string
  children: ReactNode
}

export default function GlassDropdown({
  isOpen,
  onOpenChange,
  trigger,
  align = 'end',
  ariaLabel,
  className = '',
  children,
}: GlassDropdownProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        onOpenChange(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onOpenChange(false)
        const triggerBtn = rootRef.current?.querySelector<HTMLElement>('button, a')
        triggerBtn?.focus()
        return
      }
      if (
        panelRef.current &&
        (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')
      ) {
        const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]'))
        if (items.length === 0) return
        event.preventDefault()
        const current = items.indexOf(document.activeElement as HTMLElement)
        const nextIdx = nextMenuIndex(current, items.length, event.key)
        items[nextIdx]?.focus()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onOpenChange])

  return (
    <div ref={rootRef} className={`nw-glass-dropdown ${className}`.trim()}>
      {trigger}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={panelRef}
            role="menu"
            aria-label={ariaLabel}
            data-glass=""
            data-glass-refract="soft"
            className={`nw-glass-dropdown-panel ${align === 'start' ? 'nw-glass-dropdown-start' : 'nw-glass-dropdown-end'}`}
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: DURATION.fast, ease: EASE_SMOOTH }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

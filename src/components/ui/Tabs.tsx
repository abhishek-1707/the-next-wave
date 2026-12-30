import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { SPRING_SNAPPY } from '../motion/presets'

export type TabItem<T extends string> = {
  value: T
  label: string
  count?: number
}

type TabsProps<T extends string> = {
  items: TabItem<T>[]
  value: T
  onChange: (next: T) => void
  ariaLabel: string
  className?: string
}

export default function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = '',
}: TabsProps<T>) {
  const layoutGroup = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const [fades, setFades] = useState({ left: false, right: false })

  const updateFades = useCallback(() => {
    const el = listRef.current
    if (!el) return
    const left = el.scrollLeft > 4
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setFades((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }, [])

  useEffect(() => {
    updateFades()
    const el = listRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateFades)
    observer.observe(el)
    return () => observer.disconnect()
  }, [items.length, updateFades])

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const activeBtn = el.querySelector<HTMLButtonElement>('[aria-selected="true"]')
    if (activeBtn && el.scrollWidth > el.clientWidth) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
  }, [value])

  return (
    <div
      className="nw-tabs-wrap"
      data-fade-left={fades.left ? 'true' : undefined}
      data-fade-right={fades.right ? 'true' : undefined}
    >
      <div
        ref={listRef}
        className={`nw-tabs ${className}`.trim()}
        role="tablist"
        aria-label={ariaLabel}
        onScroll={updateFades}
      >
        {items.map((item) => {
          const active = item.value === value
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`nw-tab ${active ? 'is-active' : ''}`}
              onClick={() => onChange(item.value)}
            >
              {active && (
                <motion.span
                  layoutId={`tab-pill-${layoutGroup}`}
                  className="nw-tab-indicator"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                />
              )}
              <span>{item.label}</span>
              {typeof item.count === 'number' && <span className="nw-tab-count">{item.count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

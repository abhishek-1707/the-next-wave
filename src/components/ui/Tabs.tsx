import { useId } from 'react'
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

  return (
    <div className={`nw-tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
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
  )
}

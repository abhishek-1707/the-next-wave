import type { ReactNode } from 'react'

type CardVariant = 'default' | 'interactive' | 'glass' | 'spotlight'

export default function Card({
  variant = 'default',
  flush = false,
  className = '',
  children,
}: {
  variant?: CardVariant
  flush?: boolean
  className?: string
  children: ReactNode
}) {
  const classes = [
    'nw-card',
    variant !== 'default' ? `nw-card-${variant}` : '',
    flush ? 'nw-card-flush' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div data-glass="" className={classes}>
      {children}
    </div>
  )
}

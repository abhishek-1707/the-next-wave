import type { HTMLAttributes, ReactNode } from 'react'

export type GlassCardTier = 'subtle' | 'default' | 'featured'

type GlassCardProps = HTMLAttributes<HTMLDivElement> & {
  tier?: GlassCardTier
  interactive?: boolean
  flush?: boolean
  tilt?: boolean
  refract?: boolean
  children: ReactNode
}

export default function GlassCard({
  tier = 'default',
  interactive = false,
  flush = false,
  tilt = false,
  refract = false,
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  const classes = [
    'nw-glass-card',
    tier === 'subtle' ? 'nw-glass-card-subtle' : '',
    tier === 'featured' ? 'nw-glass-card-featured' : '',
    interactive ? 'nw-glass-card-interactive' : '',
    flush ? 'nw-glass-card-flush' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      data-glass=""
      data-glass-tilt={tilt ? '' : undefined}
      data-glass-refract={refract ? 'soft' : undefined}
      className={classes}
      {...rest}
    >
      {children}
    </div>
  )
}

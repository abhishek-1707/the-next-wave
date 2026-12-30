import type { HTMLAttributes, ReactNode } from 'react'

type GlassPanelProps = HTMLAttributes<HTMLDivElement> & {
  tone?: 'neutral' | 'accent'
  blur?: 'sm' | 'md'
  flush?: boolean
  refract?: boolean
  children: ReactNode
}

export default function GlassPanel({
  tone = 'neutral',
  blur = 'md',
  flush = false,
  refract = false,
  className = '',
  children,
  ...rest
}: GlassPanelProps) {
  const classes = [
    'nw-glass-panel',
    tone === 'accent' ? 'nw-glass-panel-accent' : '',
    blur === 'sm' ? 'nw-glass-panel-sm' : '',
    flush ? 'nw-glass-panel-flush' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      data-glass=""
      data-glass-refract={refract ? 'soft' : undefined}
      className={classes}
      {...rest}
    >
      {children}
    </div>
  )
}

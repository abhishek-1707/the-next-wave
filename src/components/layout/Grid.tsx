import type { ReactNode } from 'react'

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`nw-container ${className}`.trim()}>{children}</div>
}

export function Grid({
  children,
  density = 'default',
  className = '',
}: {
  children: ReactNode
  density?: 'tight' | 'default' | 'loose'
  className?: string
}) {
  const extra = density === 'tight' ? 'nw-grid-tight' : density === 'loose' ? 'nw-grid-loose' : ''
  return <div className={`nw-grid ${extra} ${className}`.trim()}>{children}</div>
}

export function Col({
  span = 12,
  mdSpan,
  smSpan,
  className = '',
  children,
}: {
  span?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
  mdSpan?: 2 | 4 | 8
  smSpan?: 2 | 4
  className?: string
  children: ReactNode
}) {
  const classes = [
    `nw-col-${span}`,
    mdSpan ? `nw-md-col-${mdSpan}` : '',
    smSpan === 2 ? 'nw-sm-col-2' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return <div className={classes}>{children}</div>
}

import type { ReactNode } from 'react'

export type BadgeTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'err'

export default function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}) {
  const toneClass = tone === 'neutral' ? '' : `nw-badge-${tone}`
  return <span className={`nw-badge ${toneClass} ${className}`.trim()}>{children}</span>
}

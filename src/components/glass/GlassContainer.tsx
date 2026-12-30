import type { HTMLAttributes, ReactNode } from 'react'

export type GlassIntensity = 'whisper' | 'subtle' | 'balanced' | 'showcase'

type GlassContainerProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article' | 'aside'
  intensity?: GlassIntensity
  refract?: boolean
  interactive?: boolean
  children: ReactNode
}

/**
 * Semantic responsive liquid-glass container supporting calibrated intensity
 * tiers so showcase views feel dimensional while content-heavy sections remain
 * crisp and readable.
 */
export default function GlassContainer({
  as: Tag = 'div',
  intensity = 'balanced',
  refract = false,
  interactive = false,
  className = '',
  children,
  ...rest
}: GlassContainerProps) {
  const classes = [
    'nw-glass-container',
    `nw-glass-container-${intensity}`,
    interactive ? 'nw-glass-container-interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Tag
      data-glass={interactive ? '' : undefined}
      data-glass-refract={refract ? 'strong' : undefined}
      className={classes}
      {...rest}
    >
      {children}
    </Tag>
  )
}

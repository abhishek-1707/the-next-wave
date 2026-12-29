import type { ReactNode } from 'react'
import TextReveal from '../motion/TextReveal'

export type PageHeaderStat = {
  value: string | number
  label: string
}

type PageHeaderProps = {
  eyebrow: string
  title: string
  description: string
  tone?: 'cyan' | 'amber' | 'terracotta' | 'green'
  variant?: 'hero-open' | 'compact' | 'reading'
  actions?: ReactNode
  stats?: PageHeaderStat[]
  bannerImage?: string
  bannerAlt?: string
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  variant = 'hero-open',
  actions,
  stats,
}: PageHeaderProps) {
  const variantClass =
    variant === 'compact'
      ? 'editorial-header-compact'
      : variant === 'reading'
        ? 'editorial-header-reading'
        : ''

  return (
    <header className={`editorial-header ${variantClass}`.trim()}>
      <div className="editorial-header-copy">
        <p className="eyebrow" style={{ margin: 0 }}>{eyebrow}</p>
        <h1>
          <TextReveal>{title}</TextReveal>
        </h1>
        <p className="editorial-header-desc">{description}</p>
        {stats && stats.length > 0 && (
          <div className="editorial-header-meta" aria-label="Page summary">
            {stats.map((stat) => (
              <span key={stat.label} className="editorial-meta-item">
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {actions && <div className="editorial-header-actions">{actions}</div>}
    </header>
  )
}

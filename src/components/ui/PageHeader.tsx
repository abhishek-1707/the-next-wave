import type { ReactNode } from 'react'

export type PageHeaderStat = {
  value: string | number
  label: string
}

type PageHeaderProps = {
  eyebrow: string
  title: string
  description: string
  tone?: 'cyan' | 'amber' | 'terracotta' | 'green'
  actions?: ReactNode
  stats?: PageHeaderStat[]
  bannerImage?: string
  bannerAlt?: string
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  tone = 'cyan',
  actions,
  stats,
  bannerImage,
  bannerAlt = '',
}: PageHeaderProps) {
  return (
    <header className={`page-hero-band page-hero-tone-${tone} ${bannerImage ? 'has-banner' : ''} stagger-1`}>
      <div className="page-hero-main">
        <div className="page-hero-copy">
          <p className={`eyebrow ${tone === 'amber' ? 'eyebrow-amber' : ''}`} style={tone === 'terracotta' ? { color: 'var(--accent-terracotta)' } : tone === 'green' ? { color: 'var(--status-success)' } : undefined}>
            {eyebrow}
          </p>
          <h1>{title}</h1>
          <p className="page-hero-desc">{description}</p>
          {actions && <div className="page-hero-actions">{actions}</div>}
        </div>

        {bannerImage && (
          <div className="page-hero-media">
            <img src={bannerImage} alt={bannerAlt} />
          </div>
        )}
      </div>

      {stats && stats.length > 0 && (
        <div className="page-stats-strip" style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 4)}, minmax(0, 1fr))` }}>
          {stats.map((stat) => (
            <div key={stat.label} className="page-stat-cell">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      )}
    </header>
  )
}

import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description: string
  variant?: 'default' | 'error'
  align?: 'left' | 'center'
  action?: ReactNode
}

export default function EmptyState({
  title,
  description,
  variant = 'default',
  align = 'left',
  action,
}: EmptyStateProps) {
  const classes = [
    'empty-editorial',
    align === 'center' ? 'empty-editorial-center' : '',
    variant === 'error' ? 'empty-editorial-error' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} role={variant === 'error' ? 'alert' : 'status'}>
      <span className="empty-editorial-rule" aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description: string
  variant?: 'default' | 'error'
  action?: ReactNode
}

export default function EmptyState({ title, description, variant = 'default', action }: EmptyStateProps) {
  return (
    <div className={`state-box ${variant === 'error' ? 'state-box-error' : ''}`} role={variant === 'error' ? 'alert' : 'status'}>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type GlassButtonVariant = 'glass' | 'primary' | 'ghost'
export type GlassButtonSize = 'sm' | 'md' | 'lg'

type GlassButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: GlassButtonVariant
  size?: GlassButtonSize
  isLoading?: boolean
  children: ReactNode
}

export default function GlassButton({
  variant = 'glass',
  size = 'md',
  isLoading = false,
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: GlassButtonProps) {
  const classes = [
    'nw-glass-btn',
    variant === 'primary' ? 'nw-glass-btn-primary' : '',
    variant === 'ghost' ? 'nw-glass-btn-ghost' : '',
    size === 'sm' ? 'nw-glass-btn-sm' : '',
    size === 'lg' ? 'nw-glass-btn-lg' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      data-glass=""
      type={type}
      disabled={disabled || isLoading}
      className={classes}
      {...rest}
    >
      {isLoading ? 'Please wait…' : children}
    </button>
  )
}

export default function Skeleton({
  variant = 'card',
  count = 1,
  className = '',
}: {
  variant?: 'card' | 'row' | 'table' | 'hero'
  count?: number
  className?: string
}) {
  const heightClass =
    variant === 'row'
      ? 'skeleton-row'
      : variant === 'table'
        ? 'skeleton-table'
        : variant === 'hero'
          ? 'skeleton-hero'
          : 'skeleton-card'

  return (
    <>
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={`skeleton ${heightClass} ${className}`.trim()} aria-hidden="true" />
      ))}
    </>
  )
}

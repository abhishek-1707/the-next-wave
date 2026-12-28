import type { VerificationLevel } from '../lib/communityApi'

type VerificationBadgeProps = {
  level?: VerificationLevel
  showRegistered?: boolean
}

export default function VerificationBadge({ level = 'registered', showRegistered = false }: VerificationBadgeProps) {
  if (level === 'registered' && !showRegistered) return null

  const label =
    level === 'org_verified'
      ? '✓ Org verified'
      : level === 'profile_verified'
        ? '✓ Verified'
        : 'Member'

  return (
    <span className={`badge-verified badge-${level}`} title={`Verification level: ${label}`}>
      {label}
    </span>
  )
}

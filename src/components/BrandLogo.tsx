import logoPng from '../assets/next-wave-logo.png'
import { COMMUNITY } from '../data/communityContent'

type BrandLogoProps = {
  variant?: 'compact' | 'full' | 'full-lg'
  showSubtitle?: boolean
}

export default function BrandLogo({ variant = 'compact', showSubtitle = true }: BrandLogoProps) {
  if (variant === 'full' || variant === 'full-lg') {
    return (
      <img
        src={logoPng}
        alt={COMMUNITY.name}
        className={variant === 'full-lg' ? 'brand-logo-full brand-logo-full-lg' : 'brand-logo-full'}
      />
    )
  }

  return (
    <span className="brand-logo">
      <span className="brand-logo-mark-frame" aria-hidden="true">
        <img src={logoPng} alt="" />
      </span>
      <span className="brand-logo-wordmark">
        <span className="brand-logo-name">{COMMUNITY.shortName}</span>
        {showSubtitle && <span className="brand-logo-sub">Learn · Build · Connect</span>}
      </span>
    </span>
  )
}

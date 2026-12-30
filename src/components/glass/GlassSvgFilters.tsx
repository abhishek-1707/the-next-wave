/**
 * Hidden inline SVG filter definitions for subtle liquid-glass rim refraction.
 * Applied selectively via CSS @supports (backdrop-filter: url(#nw-liquid-rim))
 * on high-focus desktop Chromium overlays and spotlight cards only.
 * Non-Chromium browsers and mobile viewports gracefully fall back to crisp CSS blur.
 */
export default function GlassSvgFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <defs>
        <filter id="nw-liquid-rim" x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.011 0.016"
            numOctaves="2"
            seed="7"
            result="rawNoise"
          />
          <feGaussianBlur in="rawNoise" stdDeviation="1.5" result="smoothNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothNoise"
            scale="5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="nw-liquid-rim-soft" x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.02"
            numOctaves="2"
            seed="11"
            result="rawNoise"
          />
          <feGaussianBlur in="rawNoise" stdDeviation="1.8" result="smoothNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothNoise"
            scale="3"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}

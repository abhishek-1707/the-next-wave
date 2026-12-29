export default function HeroVisualFallback() {
  return (
    <div className="hero-css-fallback" aria-hidden="true">
      <div className="hero-css-grid-overlay" />
      <svg viewBox="0 0 480 380" width="100%" height="100%" fill="none" style={{ maxWidth: 460, opacity: 0.9 }}>
        <defs>
          <radialGradient id="nwOrbGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
            <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="240" cy="190" r="150" fill="url(#nwOrbGlow)" />
        <ellipse cx="240" cy="190" rx="146" ry="54" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.2" transform="rotate(-14 240 190)" />
        <ellipse cx="240" cy="190" rx="122" ry="86" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="1" transform="rotate(24 240 190)" />
        <ellipse cx="240" cy="190" rx="170" ry="38" stroke="#38BDF8" strokeOpacity="0.18" strokeWidth="1" transform="rotate(8 240 190)" />
        <path d="M55 215 Q 150 115, 240 190 T 425 165" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.6" />
        <path d="M75 245 Q 160 155, 240 212 T 410 195" stroke="#7DD3FC" strokeOpacity="0.4" strokeWidth="1.2" />
        <circle cx="150" cy="154" r="4" fill="#38BDF8" />
        <circle cx="240" cy="190" r="5" fill="#7DD3FC" />
        <circle cx="332" cy="176" r="3.5" fill="#38BDF8" />
        <circle cx="290" cy="126" r="3" fill="#38BDF8" fillOpacity="0.7" />
        <circle cx="195" cy="250" r="3" fill="#38BDF8" fillOpacity="0.7" />
      </svg>
    </div>
  )
}

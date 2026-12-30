import { useEffect, useState, type ReactNode } from 'react'

type GlassNavigationProps = {
  className?: string
  children: ReactNode
}

export default function GlassNavigation({ className = '', children }: GlassNavigationProps) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    function onScroll() {
      const next = window.scrollY > 18
      setScrolled((prev) => (prev === next ? prev : next))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`nw-glass-nav ${className}`.trim()}
      data-scrolled={scrolled ? 'true' : 'false'}
    >
      {children}
    </header>
  )
}

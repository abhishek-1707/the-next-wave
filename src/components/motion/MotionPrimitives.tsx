import { useRef, type ReactNode } from 'react'
import { motion, useScroll, useSpring, useTransform, useMotionValue } from 'motion/react'
import { DURATION, EASE_SMOOTH } from './presets'

export function Reveal({
  children,
  delay = 0,
  y = 14,
  className = '',
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.01 }}
      transition={{ duration: DURATION.slow, delay, ease: EASE_SMOOTH }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerGroup({
  children,
  className = '',
  stagger = 0.045,
}: {
  children: ReactNode
  className?: string
  stagger?: number
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.01 }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: stagger } },
      }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: DURATION.med, ease: EASE_SMOOTH } },
      }}
    >
      {children}
    </motion.div>
  )
}

export function ParallaxBand({
  children,
  offset = 14,
  className = '',
}: {
  children: ReactNode
  offset?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset])

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  )
}

export function TiltCard({
  children,
  maxDeg = 4,
  className = '',
}: {
  children: ReactNode
  maxDeg?: number
  className?: string
}) {
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rectRef = useRef<DOMRect | null>(null)
  const springX = useSpring(rx, { stiffness: 260, damping: 24 })
  const springY = useSpring(ry, { stiffness: 260, damping: 24 })

  function handleEnter(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return
    rectRef.current = event.currentTarget.getBoundingClientRect()
  }

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return
    const rect = rectRef.current ?? event.currentTarget.getBoundingClientRect()
    rectRef.current = rect
    if (rect.width <= 0 || rect.height <= 0) return
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    rx.set(-py * maxDeg * 2)
    ry.set(px * maxDeg * 2)
  }

  function handleLeave() {
    rectRef.current = null
    rx.set(0)
    ry.set(0)
  }

  return (
    <div className={`tilt-frame ${className}`.trim()}>
      <motion.div
        className="tilt-inner"
        style={{ rotateX: springX, rotateY: springY }}
        onPointerEnter={handleEnter}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
      >
        {children}
      </motion.div>
    </div>
  )
}

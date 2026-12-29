import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { DURATION, EASE_SMOOTH } from './presets'

export default function TextReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  return (
    <span className={`text-mask-line ${className}`.trim()}>
      <motion.span
        style={{ display: 'inline-block' }}
        initial={{ y: '105%', opacity: 0.01 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: DURATION.slow, delay, ease: EASE_SMOOTH }}
      >
        {children}
      </motion.span>
    </span>
  )
}

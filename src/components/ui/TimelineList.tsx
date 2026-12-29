import { useRef, type ReactNode } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'

export type TimelineEntry = {
  id: string
  content: ReactNode
}

export default function TimelineList({ items }: { items: TimelineEntry[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 80%', 'end 65%'],
  })
  const scaleY = useTransform(scrollYProgress, [0, 1], [0.06, 1])

  return (
    <div ref={ref} className="nw-timeline">
      <div className="nw-timeline-rail" aria-hidden="true">
        <motion.div className="nw-timeline-fill" style={{ scaleY }} />
      </div>
      {items.map((item) => (
        <div key={item.id} className="nw-timeline-item">
          <span className="nw-timeline-dot" aria-hidden="true" />
          {item.content}
        </div>
      ))}
    </div>
  )
}

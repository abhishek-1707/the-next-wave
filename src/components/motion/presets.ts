export const EASE_SMOOTH: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export const DURATION = {
  fast: 0.16,
  med: 0.28,
  slow: 0.48,
}

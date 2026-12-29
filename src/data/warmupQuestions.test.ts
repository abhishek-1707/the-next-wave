import { describe, expect, it } from 'vitest'
import { WARMUP_QUESTIONS, getDailyWarmupIndex } from './warmupQuestions'

describe('warmupQuestions', () => {
  it('contains valid unique questions with in-bounds correct answers', () => {
    const ids = new Set(WARMUP_QUESTIONS.map((q) => q.id))
    expect(ids.size).toBe(WARMUP_QUESTIONS.length)
    for (const q of WARMUP_QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2)
      expect(q.correctIndex).toBeGreaterThanOrEqual(0)
      expect(q.correctIndex).toBeLessThan(q.options.length)
      expect(q.explanation.length).toBeGreaterThan(10)
    }
  })

  it('returns deterministic in-bounds daily indices', () => {
    const idxA = getDailyWarmupIndex(new Date('2026-12-29T10:00:00Z'))
    const idxB = getDailyWarmupIndex(new Date('2026-12-29T23:59:59Z'))
    expect(idxA).toBe(idxB)
    expect(idxA).toBeGreaterThanOrEqual(0)
    expect(idxA).toBeLessThan(WARMUP_QUESTIONS.length)
  })
})

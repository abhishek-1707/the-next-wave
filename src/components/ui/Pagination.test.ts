import { describe, expect, it } from 'vitest'
import { buildPageWindow } from './Pagination'

describe('buildPageWindow', () => {
  it('returns all pages when total <= 7', () => {
    expect(buildPageWindow(2, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('adds ellipses cleanly on large page counts', () => {
    expect(buildPageWindow(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10])
    expect(buildPageWindow(1, 10)).toEqual([1, 2, 'ellipsis', 10])
    expect(buildPageWindow(10, 10)).toEqual([1, 'ellipsis', 9, 10])
  })
})

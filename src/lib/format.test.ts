import { describe, expect, it } from 'vitest'
import { getProjectStatusClass, getProjectStatusLabel, isProjectStatus, isSafeHttpUrl } from './format'

describe('isSafeHttpUrl', () => {
  it('allows http and https URLs', () => {
    expect(isSafeHttpUrl('https://github.com/example')).toBe(true)
    expect(isSafeHttpUrl('http://localhost:5173/demo')).toBe(true)
  })

  it('rejects unsafe or malformed URLs', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isSafeHttpUrl('ftp://example.com')).toBe(false)
    expect(isSafeHttpUrl('not-a-url')).toBe(false)
    expect(isSafeHttpUrl('')).toBe(false)
    expect(isSafeHttpUrl(null)).toBe(false)
    expect(isSafeHttpUrl(undefined)).toBe(false)
  })
})

describe('project status helpers', () => {
  it('validates allowed project statuses', () => {
    expect(isProjectStatus('idea')).toBe(true)
    expect(isProjectStatus('recruiting')).toBe(true)
    expect(isProjectStatus('building')).toBe(true)
    expect(isProjectStatus('completed')).toBe(true)
    expect(isProjectStatus('archived')).toBe(false)
  })

  it('returns readable labels and tag classes', () => {
    expect(getProjectStatusLabel('recruiting')).toBe('Recruiting')
    expect(getProjectStatusClass('recruiting')).toContain('tag-amber')
    expect(getProjectStatusLabel('building')).toBe('Building')
    expect(getProjectStatusClass('building')).toContain('tag-cyan')
    expect(getProjectStatusLabel(undefined)).toBe('Completed')
  })
})

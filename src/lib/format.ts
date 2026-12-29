import type { ProjectStatus } from './types'

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false
  // Intentionally reject ASCII control characters and whitespace in URLs.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s]/.test(url)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function formatCalendarDate(value: string | null | undefined): string {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2]) - 1
    const day = Number(match[3])
    return new Date(year, month, day).toLocaleDateString()
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString()
}

export function isProjectStatus(value: unknown): value is ProjectStatus {
  return value === 'idea' || value === 'recruiting' || value === 'building' || value === 'completed'
}

export function getProjectStatusLabel(status?: ProjectStatus): string {
  switch (status) {
    case 'idea': return 'Idea'
    case 'recruiting': return 'Recruiting'
    case 'building': return 'Building'
    default: return 'Completed'
  }
}

export function getProjectStatusClass(status?: ProjectStatus): string {
  switch (status) {
    case 'idea': return 'tag'
    case 'recruiting': return 'tag tag-amber'
    case 'building': return 'tag tag-cyan'
    default: return 'tag tag-green'
  }
}

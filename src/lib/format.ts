import type { ProjectStatus } from './types'

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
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

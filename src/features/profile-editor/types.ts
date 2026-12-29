import type { ProfileVisibility, ProjectStatus } from '../../lib/types'

export type TeamMemberDraft = {
  name: string
  contribution: string
}

export type ProjectDraft = {
  id?: string
  title: string
  description: string
  contribution: string
  technologies: string
  demoUrl: string
  sourceUrl: string
  coverImageUrl: string
  projectStatus: ProjectStatus
  rolesNeeded: string
  topics: string
  teamMembers: TeamMemberDraft[]
}

export type AchievementDraft = {
  id?: string
  title: string
  description: string
  occurredOn: string
  evidenceUrl: string
}

export type PortfolioDraft = {
  name: string
  headline: string
  bio: string
  avatarUrl: string
  skills: string
  memberRole: string
  interests: string
  visibility: ProfileVisibility
  github: string
  linkedin: string
  website: string
  projects: ProjectDraft[]
  achievements: AchievementDraft[]
}

export const DRAFT_STORAGE_KEY = 'nextwave_portfolio_draft_v1'

export const emptyProject = (): ProjectDraft => ({
  title: '',
  description: '',
  contribution: '',
  technologies: '',
  demoUrl: '',
  sourceUrl: '',
  coverImageUrl: '',
  projectStatus: 'completed',
  rolesNeeded: '',
  topics: '',
  teamMembers: [],
})

export const emptyAchievement = (): AchievementDraft => ({
  title: '',
  description: '',
  occurredOn: '',
  evidenceUrl: '',
})

export const emptyDraft: PortfolioDraft = {
  name: '',
  headline: '',
  bio: '',
  avatarUrl: '',
  skills: '',
  memberRole: 'builder',
  interests: '',
  visibility: 'public',
  github: '',
  linkedin: '',
  website: '',
  projects: [emptyProject()],
  achievements: [emptyAchievement()],
}

export function splitCsv(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

export function readSavedDraft(): PortfolioDraft {
  try {
    const stored = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!stored) return emptyDraft
    const parsed = JSON.parse(stored) as Partial<PortfolioDraft>
    return {
      ...emptyDraft,
      ...parsed,
      projects: (Array.isArray(parsed.projects) && parsed.projects.length ? parsed.projects : [emptyProject()]).map(
        (project) => ({
          ...emptyProject(),
          ...project,
          teamMembers: Array.isArray(project.teamMembers) ? project.teamMembers : [],
        }),
      ),
      achievements: (Array.isArray(parsed.achievements) && parsed.achievements.length
        ? parsed.achievements
        : [emptyAchievement()]
      ).map((achievement) => ({
        ...emptyAchievement(),
        ...achievement,
      })),
    }
  } catch {
    return emptyDraft
  }
}

export function writeSavedDraft(draft: PortfolioDraft): boolean {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

import { supabase } from './supabase'

export type VerificationLevel = 'registered' | 'profile_verified' | 'org_verified'
export type ProfileVisibility = 'public' | 'members' | 'private'
export type ProjectStatus = 'idea' | 'recruiting' | 'building' | 'completed'

export type TeamMember = {
  name: string
  contribution: string
}

export type ExternalLinks = {
  github?: string
  linkedin?: string
  website?: string
}

export type PublicProfile = {
  id: string
  slug: string
  display_name: string
  headline: string
  bio: string
  skills: string[]
  status?: string
  avatar_url?: string | null
  member_role?: string
  interests?: string[]
  external_links?: ExternalLinks
  visibility?: ProfileVisibility
  verification_level?: VerificationLevel
  created_at?: string
}

export type PublicProject = {
  id: string
  user_id: string
  title: string
  description: string
  contribution?: string
  technologies?: string[]
  demo_url?: string | null
  source_url?: string | null
  team_members: TeamMember[]
  sort_order?: number
  status?: string
  project_status?: ProjectStatus
  roles_needed?: string[]
  topics?: string[]
  created_at?: string
}

export type PublicAchievement = {
  id: string
  user_id: string
  title: string
  details: string
  occurred_on?: string | null
  evidence_url?: string | null
  sort_order?: number
  status?: string
  created_at?: string
}

function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const code = 'code' in error ? String(error.code ?? '') : ''
  const message = 'message' in error ? String(error.message ?? '') : ''
  return code === '42703' || code === 'PGRST204' || /column .* does not exist/i.test(message)
}

export async function fetchPublicProfiles(): Promise<PublicProfile[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('profiles')
    .select('id, slug, display_name, headline, bio, skills, avatar_url, member_role, interests, external_links, visibility, verification_level, created_at')
    .eq('status', 'approved')
    .order('display_name')
    .limit(500)

  if (!extended.error) {
    return (extended.data ?? []) as PublicProfile[]
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('profiles')
      .select('id, slug, display_name, headline, bio, skills, created_at')
      .eq('status', 'approved')
      .order('display_name')
      .limit(500)
    if (base.error) throw base.error
    return (base.data ?? []).map((row) => ({
      ...row,
      member_role: 'member',
      verification_level: 'registered' as const,
      visibility: 'public' as const,
    }))
  }

  throw extended.error
}

export async function fetchProfileBySlug(slug: string): Promise<PublicProfile | null> {
  if (!supabase) return null

  const extended = await supabase
    .from('profiles')
    .select('id, slug, display_name, headline, bio, skills, avatar_url, member_role, interests, external_links, visibility, verification_level, created_at')
    .eq('slug', slug)
    .eq('status', 'approved')
    .maybeSingle()

  if (!extended.error) {
    return (extended.data as PublicProfile | null) ?? null
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('profiles')
      .select('id, slug, display_name, headline, bio, skills, created_at')
      .eq('slug', slug)
      .eq('status', 'approved')
      .maybeSingle()
    if (base.error) throw base.error
    if (!base.data) return null
    return {
      ...base.data,
      member_role: 'member',
      verification_level: 'registered',
      visibility: 'public',
    }
  }

  throw extended.error
}

export async function fetchPublicProjects(): Promise<PublicProject[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('projects')
    .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, project_status, roles_needed, topics, created_at')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(1000)

  if (!extended.error) {
    return normalizeProjects(extended.data ?? [])
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, created_at')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (base.error) throw base.error
    return normalizeProjects(base.data ?? [])
  }

  throw extended.error
}

export async function fetchProjectById(id: string): Promise<PublicProject | null> {
  if (!supabase) return null

  const extended = await supabase
    .from('projects')
    .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, project_status, roles_needed, topics, created_at')
    .eq('id', id)
    .eq('status', 'approved')
    .maybeSingle()

  if (!extended.error) {
    return extended.data ? normalizeProjects([extended.data])[0] : null
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, created_at')
      .eq('id', id)
      .eq('status', 'approved')
      .maybeSingle()
    if (base.error) throw base.error
    return base.data ? normalizeProjects([base.data])[0] : null
  }

  throw extended.error
}

export async function fetchProjectsByUserId(userId: string): Promise<PublicProject[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('projects')
    .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, project_status, roles_needed, topics, created_at')
    .eq('user_id', userId)
    .eq('status', 'approved')
    .order('sort_order')

  if (!extended.error) {
    return normalizeProjects(extended.data ?? [])
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select('id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, created_at')
      .eq('user_id', userId)
      .eq('status', 'approved')
      .order('sort_order')
    if (base.error) throw base.error
    return normalizeProjects(base.data ?? [])
  }

  throw extended.error
}

export async function fetchPublicAchievements(userId?: string): Promise<PublicAchievement[]> {
  if (!supabase) return []

  let query = supabase
    .from('achievements')
    .select('id, user_id, title, details, occurred_on, evidence_url, sort_order, created_at')
    .eq('status', 'approved')

  if (userId) {
    query = query.eq('user_id', userId).order('sort_order')
  } else {
    query = query.order('created_at', { ascending: false }).limit(500)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as PublicAchievement[]
}

function normalizeProjects(rows: Record<string, unknown>[]): PublicProject[] {
  return rows.map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    contribution: typeof row.contribution === 'string' ? row.contribution : '',
    technologies: Array.isArray(row.technologies) ? row.technologies.map(String) : [],
    demo_url: typeof row.demo_url === 'string' ? row.demo_url : null,
    source_url: typeof row.source_url === 'string' ? row.source_url : null,
    team_members: Array.isArray(row.team_members) ? (row.team_members as TeamMember[]) : [],
    sort_order: typeof row.sort_order === 'number' ? row.sort_order : 0,
    project_status: isProjectStatus(row.project_status) ? row.project_status : 'completed',
    roles_needed: Array.isArray(row.roles_needed) ? row.roles_needed.map(String) : [],
    topics: Array.isArray(row.topics) ? row.topics.map(String) : [],
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  }))
}

function isProjectStatus(value: unknown): value is ProjectStatus {
  return value === 'idea' || value === 'recruiting' || value === 'building' || value === 'completed'
}

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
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

export { isMissingColumnError }

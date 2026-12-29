import { supabase } from './supabase'
import { isProjectStatus } from './format'
import type { PublicAchievement, PublicProfile, PublicProject, TeamMember } from './types'

export type {
  ExternalLinks,
  ProfileVisibility,
  ProjectStatus,
  PublicAchievement,
  PublicProfile,
  PublicProject,
  TeamMember,
  VerificationLevel,
} from './types'

export { getProjectStatusClass, getProjectStatusLabel, isSafeHttpUrl } from './format'

export const PROFILE_BASE_COLUMNS =
  'id, slug, display_name, headline, bio, skills, created_at'
export const PROFILE_EXTENDED_COLUMNS =
  'id, slug, display_name, headline, bio, skills, avatar_url, member_role, interests, external_links, visibility, verification_level, created_at'

export const PROJECT_BASE_COLUMNS =
  'id, user_id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order, created_at'
export const PROJECT_EXTENDED_COLUMNS =
  'id, user_id, title, description, contribution, technologies, demo_url, source_url, cover_image_url, team_members, sort_order, project_status, roles_needed, topics, created_at'

export const ACHIEVEMENT_COLUMNS =
  'id, user_id, title, details, occurred_on, evidence_url, sort_order, created_at'

export function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const code = 'code' in error ? String(error.code ?? '') : ''
  const message = 'message' in error ? String(error.message ?? '') : ''
  return code === '42703' || code === 'PGRST204' || /column .* does not exist/i.test(message)
}

function toBaseProfile(row: PublicProfile): PublicProfile {
  return {
    ...row,
    member_role: 'member',
    verification_level: 'registered',
    visibility: 'public',
  }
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
    cover_image_url: typeof row.cover_image_url === 'string' ? row.cover_image_url : null,
    team_members: Array.isArray(row.team_members) ? (row.team_members as TeamMember[]) : [],
    sort_order: typeof row.sort_order === 'number' ? row.sort_order : 0,
    project_status: isProjectStatus(row.project_status) ? row.project_status : 'completed',
    roles_needed: Array.isArray(row.roles_needed) ? row.roles_needed.map(String) : [],
    topics: Array.isArray(row.topics) ? row.topics.map(String) : [],
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  }))
}

/* ============================================================================
   Profiles
   ============================================================================ */

export async function fetchPublicProfiles(): Promise<PublicProfile[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('profiles')
    .select(PROFILE_EXTENDED_COLUMNS)
    .eq('status', 'approved')
    .order('display_name')
    .limit(500)

  if (!extended.error) return (extended.data ?? []) as unknown as PublicProfile[]

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('profiles')
      .select(PROFILE_BASE_COLUMNS)
      .eq('status', 'approved')
      .order('display_name')
      .limit(500)
    if (base.error) throw base.error
    return ((base.data ?? []) as unknown as PublicProfile[]).map(toBaseProfile)
  }

  throw extended.error
}

export async function fetchProfileBySlug(slug: string): Promise<PublicProfile | null> {
  if (!supabase) return null

  const extended = await supabase
    .from('profiles')
    .select(PROFILE_EXTENDED_COLUMNS)
    .eq('slug', slug)
    .eq('status', 'approved')
    .maybeSingle()

  if (!extended.error) return (extended.data as unknown as PublicProfile | null) ?? null

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('profiles')
      .select(PROFILE_BASE_COLUMNS)
      .eq('slug', slug)
      .eq('status', 'approved')
      .maybeSingle()
    if (base.error) throw base.error
    return base.data ? toBaseProfile(base.data as unknown as PublicProfile) : null
  }

  throw extended.error
}

/* ============================================================================
   Projects
   ============================================================================ */

export async function fetchPublicProjects(): Promise<PublicProject[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('projects')
    .select(PROJECT_EXTENDED_COLUMNS)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(1000)

  if (!extended.error) return normalizeProjects((extended.data ?? []) as unknown as Record<string, unknown>[])

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select(PROJECT_BASE_COLUMNS)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (base.error) throw base.error
    return normalizeProjects((base.data ?? []) as unknown as Record<string, unknown>[])
  }

  throw extended.error
}

export async function fetchProjectById(id: string): Promise<PublicProject | null> {
  if (!supabase) return null

  const extended = await supabase
    .from('projects')
    .select(PROJECT_EXTENDED_COLUMNS)
    .eq('id', id)
    .eq('status', 'approved')
    .maybeSingle()

  if (!extended.error) {
    return extended.data ? normalizeProjects([extended.data as unknown as Record<string, unknown>])[0] : null
  }

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select(PROJECT_BASE_COLUMNS)
      .eq('id', id)
      .eq('status', 'approved')
      .maybeSingle()
    if (base.error) throw base.error
    return base.data ? normalizeProjects([base.data as unknown as Record<string, unknown>])[0] : null
  }

  throw extended.error
}

export async function fetchProjectsByUserId(userId: string): Promise<PublicProject[]> {
  if (!supabase) return []

  const extended = await supabase
    .from('projects')
    .select(PROJECT_EXTENDED_COLUMNS)
    .eq('user_id', userId)
    .eq('status', 'approved')
    .order('sort_order')

  if (!extended.error) return normalizeProjects((extended.data ?? []) as unknown as Record<string, unknown>[])

  if (isMissingColumnError(extended.error)) {
    const base = await supabase
      .from('projects')
      .select(PROJECT_BASE_COLUMNS)
      .eq('user_id', userId)
      .eq('status', 'approved')
      .order('sort_order')
    if (base.error) throw base.error
    return normalizeProjects((base.data ?? []) as unknown as Record<string, unknown>[])
  }

  throw extended.error
}

/* ============================================================================
   Achievements
   ============================================================================ */

export async function fetchPublicAchievements(userId?: string): Promise<PublicAchievement[]> {
  if (!supabase) return []

  let query = supabase
    .from('achievements')
    .select(ACHIEVEMENT_COLUMNS)
    .eq('status', 'approved')

  query = userId
    ? query.eq('user_id', userId).order('sort_order')
    : query.order('created_at', { ascending: false }).limit(500)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as PublicAchievement[]
}

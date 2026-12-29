import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ACHIEVEMENT_COLUMNS,
  isMissingColumnError,
  PROFILE_BASE_COLUMNS,
  PROFILE_EXTENDED_COLUMNS,
  PROJECT_BASE_COLUMNS,
  PROJECT_EXTENDED_COLUMNS,
} from '../../lib/communityApi'
import { isProjectStatus } from '../../lib/format'
import {
  emptyAchievement,
  emptyProject,
  splitCsv,
  type AchievementDraft,
  type PortfolioDraft,
  type ProjectDraft,
  type TeamMemberDraft,
} from './types'

export type LoadedProfile = {
  draft: PortfolioDraft
  slug: string
  statusMessage: string
}

const EDITOR_PROFILE_EXTENDED = `${PROFILE_EXTENDED_COLUMNS}, status`
const EDITOR_PROFILE_BASE = `${PROFILE_BASE_COLUMNS}, status`

export async function loadMemberProfile(
  client: SupabaseClient,
  userId: string,
): Promise<LoadedProfile | null> {
  let profileRow: Record<string, unknown> | null
  const extendedProfile = await client
    .from('profiles')
    .select(EDITOR_PROFILE_EXTENDED)
    .eq('id', userId)
    .maybeSingle()

  if (!extendedProfile.error) {
    profileRow = extendedProfile.data as unknown as Record<string, unknown> | null
  } else if (isMissingColumnError(extendedProfile.error)) {
    const baseProfile = await client
      .from('profiles')
      .select(EDITOR_PROFILE_BASE)
      .eq('id', userId)
      .maybeSingle()
    if (baseProfile.error) throw baseProfile.error
    profileRow = baseProfile.data as unknown as Record<string, unknown> | null
  } else {
    throw extendedProfile.error
  }

  if (!profileRow) return null

  let projectRows: Record<string, unknown>[]
  const extendedProjects = await client
    .from('projects')
    .select(PROJECT_EXTENDED_COLUMNS)
    .eq('user_id', userId)
    .order('sort_order')

  if (!extendedProjects.error) {
    projectRows = (extendedProjects.data ?? []) as unknown as Record<string, unknown>[]
  } else if (isMissingColumnError(extendedProjects.error)) {
    const baseProjects = await client
      .from('projects')
      .select(PROJECT_BASE_COLUMNS)
      .eq('user_id', userId)
      .order('sort_order')
    if (baseProjects.error) throw baseProjects.error
    projectRows = (baseProjects.data ?? []) as unknown as Record<string, unknown>[]
  } else {
    throw extendedProjects.error
  }

  const achievementResult = await client
    .from('achievements')
    .select(ACHIEVEMENT_COLUMNS)
    .eq('user_id', userId)
    .order('sort_order')

  if (achievementResult.error) throw achievementResult.error

  const links = (profileRow.external_links && typeof profileRow.external_links === 'object')
    ? (profileRow.external_links as Record<string, unknown>)
    : {}

  const projects: ProjectDraft[] = projectRows.map((p) => ({
    id: String(p.id),
    title: String(p.title ?? ''),
    description: String(p.description ?? ''),
    contribution: typeof p.contribution === 'string' ? p.contribution : '',
    technologies: Array.isArray(p.technologies) ? p.technologies.join(', ') : '',
    demoUrl: typeof p.demo_url === 'string' ? p.demo_url : '',
    sourceUrl: typeof p.source_url === 'string' ? p.source_url : '',
    coverImageUrl: typeof p.cover_image_url === 'string' ? p.cover_image_url : '',
    projectStatus: isProjectStatus(p.project_status) ? p.project_status : 'completed',
    rolesNeeded: Array.isArray(p.roles_needed) ? p.roles_needed.join(', ') : '',
    topics: Array.isArray(p.topics) ? p.topics.join(', ') : '',
    teamMembers: Array.isArray(p.team_members) ? (p.team_members as TeamMemberDraft[]) : [],
  }))

  const achievements: AchievementDraft[] = (achievementResult.data ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    description: a.details,
    occurredOn: a.occurred_on ?? '',
    evidenceUrl: a.evidence_url ?? '',
  }))

  return {
    slug: typeof profileRow.slug === 'string' ? profileRow.slug : '',
    statusMessage:
      profileRow.status === 'approved'
        ? 'Your profile is live in the community. Publish again after making edits.'
        : profileRow.status === 'rejected'
          ? 'This profile was rejected by a moderator and cannot be re-published without admin review.'
          : 'Your draft profile is loaded. Click Publish to make it visible.',
    draft: {
      name: String(profileRow.display_name ?? ''),
      headline: String(profileRow.headline ?? ''),
      bio: String(profileRow.bio ?? ''),
      avatarUrl: typeof profileRow.avatar_url === 'string' ? profileRow.avatar_url : '',
      skills: Array.isArray(profileRow.skills) ? profileRow.skills.join(', ') : '',
      memberRole: typeof profileRow.member_role === 'string' ? profileRow.member_role : 'builder',
      interests: Array.isArray(profileRow.interests) ? profileRow.interests.join(', ') : '',
      visibility: (profileRow.visibility === 'public' || profileRow.visibility === 'members' || profileRow.visibility === 'private')
        ? profileRow.visibility
        : 'public',
      github: typeof links.github === 'string' ? links.github : '',
      linkedin: typeof links.linkedin === 'string' ? links.linkedin : '',
      website: typeof links.website === 'string' ? links.website : '',
      projects: projects.length ? projects : [emptyProject()],
      achievements: achievements.length ? achievements : [emptyAchievement()],
    },
  }
}

function isMissingFunctionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const code = 'code' in error ? String(error.code ?? '') : ''
  const message = 'message' in error ? String(error.message ?? '') : ''
  return code === '42883' || code === 'PGRST202' || /could not find the function/i.test(message)
}

function buildExternalLinks(draft: PortfolioDraft): Record<string, string> {
  return {
    ...(draft.github.trim() ? { github: draft.github.trim() } : {}),
    ...(draft.linkedin.trim() ? { linkedin: draft.linkedin.trim() } : {}),
    ...(draft.website.trim() ? { website: draft.website.trim() } : {}),
  }
}

export async function publishMemberProfile(
  client: SupabaseClient,
  userId: string,
  draft: PortfolioDraft,
): Promise<{ updatedDraft: PortfolioDraft; slug: string }> {
  const externalLinks = buildExternalLinks(draft)

  const rpcProjects = draft.projects
    .map((project, index) => ({ project, index }))
    .filter(({ project }) => project.title.trim())
    .map(({ project, index }) => ({
      ...(project.id ? { id: project.id } : {}),
      title: project.title.trim(),
      description: project.description.trim(),
      contribution: project.contribution.trim(),
      technologies: splitCsv(project.technologies),
      demo_url: project.demoUrl.trim() || null,
      source_url: project.sourceUrl.trim() || null,
      cover_image_url: project.coverImageUrl.trim() || null,
      team_members: project.teamMembers
        .map((m) => ({ name: m.name.trim(), contribution: m.contribution.trim() }))
        .filter((m) => m.name),
      project_status: project.projectStatus,
      roles_needed: splitCsv(project.rolesNeeded),
      topics: splitCsv(project.topics),
      sort_order: index,
    }))

  const rpcAchievements = draft.achievements
    .map((achievement, index) => ({ achievement, index }))
    .filter(({ achievement }) => achievement.title.trim())
    .map(({ achievement, index }) => ({
      ...(achievement.id ? { id: achievement.id } : {}),
      title: achievement.title.trim(),
      details: achievement.description.trim(),
      occurred_on: achievement.occurredOn.trim() || null,
      evidence_url: achievement.evidenceUrl.trim() || null,
      sort_order: index,
    }))

  // Prefer the single-transaction SECURITY INVOKER RPC (preserves existing slug).
  const rpcResult = await client.rpc('publish_my_portfolio', {
    p_profile: {
      display_name: draft.name.trim(),
      headline: draft.headline.trim(),
      bio: draft.bio.trim(),
      avatar_url: draft.avatarUrl.trim() || null,
      skills: splitCsv(draft.skills),
      member_role: draft.memberRole.trim() || 'builder',
      interests: splitCsv(draft.interests),
      visibility: draft.visibility,
      external_links: externalLinks,
    },
    p_projects: rpcProjects,
    p_achievements: rpcAchievements,
  })

  if (!rpcResult.error && rpcResult.data && typeof rpcResult.data === 'object') {
    const payload = rpcResult.data as {
      slug?: string
      projects?: { sort_order: number; id: string }[]
      achievements?: { sort_order: number; id: string }[]
    }
    const projectIds = new Map((payload.projects ?? []).map((p) => [p.sort_order, p.id]))
    const achievementIds = new Map((payload.achievements ?? []).map((a) => [a.sort_order, a.id]))
    const updatedDraft: PortfolioDraft = {
      ...draft,
      projects: draft.projects.map((p, idx) => {
        const id = projectIds.get(idx)
        return id ? { ...p, id } : p
      }),
      achievements: draft.achievements.map((a, idx) => {
        const id = achievementIds.get(idx)
        return id ? { ...a, id } : a
      }),
    }
    return { updatedDraft, slug: String(payload.slug ?? '') }
  }

  if (rpcResult.error && !isMissingFunctionError(rpcResult.error)) {
    throw rpcResult.error
  }

  // Fallback for databases where migration 20261228000200 hasn't been applied yet.
  const [
    { data: existingProfile, error: existingProfileErr },
    { data: oldProjects, error: oldProjErr },
    { data: oldAchievements, error: oldAchErr },
  ] = await Promise.all([
    client.from('profiles').select('slug').eq('id', userId).maybeSingle(),
    client.from('projects').select('id').eq('user_id', userId),
    client.from('achievements').select('id').eq('user_id', userId),
  ])
  if (existingProfileErr) throw existingProfileErr
  if (oldProjErr) throw oldProjErr
  if (oldAchErr) throw oldAchErr

  const slugBase =
    draft.name
      .trim()
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'member'
  // Preserve existing slug so shared /members/:slug links don't break on rename.
  const slug =
    typeof existingProfile?.slug === 'string' && existingProfile.slug
      ? existingProfile.slug
      : `${slugBase}-${userId.slice(0, 8)}`

  const baseProfilePayload = {
    id: userId,
    slug,
    display_name: draft.name.trim(),
    headline: draft.headline.trim(),
    bio: draft.bio.trim(),
    skills: splitCsv(draft.skills),
    status: 'approved' as const,
  }

  const extendedProfilePayload = {
    ...baseProfilePayload,
    avatar_url: draft.avatarUrl.trim() || null,
    member_role: draft.memberRole.trim() || 'builder',
    interests: splitCsv(draft.interests),
    visibility: draft.visibility,
    external_links: externalLinks,
  }

  // Never include verification_level from client code (protected by DB trigger).
  let profileUpsert = await client.from('profiles').upsert(extendedProfilePayload)
  if (profileUpsert.error && isMissingColumnError(profileUpsert.error)) {
    profileUpsert = await client.from('profiles').upsert(baseProfilePayload)
  }
  if (profileUpsert.error) throw profileUpsert.error

  const projectIndexById = new Map<string, number>()
  const baseProjectRows = draft.projects
    .map((project, index) => ({ project, index }))
    .filter(({ project }) => project.title.trim())
    .map(({ project, index }) => {
      const id = project.id ?? crypto.randomUUID()
      projectIndexById.set(id, index)
      return {
        id,
        user_id: userId,
        title: project.title.trim(),
        description: project.description.trim(),
        contribution: project.contribution.trim(),
        technologies: splitCsv(project.technologies),
        demo_url: project.demoUrl.trim() || null,
        source_url: project.sourceUrl.trim() || null,
        team_members: project.teamMembers
          .map((m) => ({ name: m.name.trim(), contribution: m.contribution.trim() }))
          .filter((m) => m.name),
        sort_order: index,
        status: 'approved' as const,
      }
    })

  const extendedProjectRows = baseProjectRows.map((row) => {
    const idx = projectIndexById.get(row.id) ?? 0
    const src = draft.projects[idx]
    return {
      ...row,
      cover_image_url: src.coverImageUrl.trim() || null,
      project_status: src.projectStatus,
      roles_needed: splitCsv(src.rolesNeeded),
      topics: splitCsv(src.topics),
    }
  })

  if (extendedProjectRows.length) {
    let projectUpsert = await client.from('projects').upsert(extendedProjectRows)
    if (projectUpsert.error && isMissingColumnError(projectUpsert.error)) {
      projectUpsert = await client.from('projects').upsert(baseProjectRows)
    }
    if (projectUpsert.error) throw projectUpsert.error
  }

  const achievementIndexById = new Map<string, number>()
  const achievementRows = draft.achievements
    .map((achievement, index) => ({ achievement, index }))
    .filter(({ achievement }) => achievement.title.trim())
    .map(({ achievement, index }) => {
      const id = achievement.id ?? crypto.randomUUID()
      achievementIndexById.set(id, index)
      return {
        id,
        user_id: userId,
        title: achievement.title.trim(),
        details: achievement.description.trim(),
        occurred_on: achievement.occurredOn.trim() || null,
        evidence_url: achievement.evidenceUrl.trim() || null,
        sort_order: index,
        status: 'approved' as const,
      }
    })

  if (achievementRows.length) {
    const { error: achErr } = await client.from('achievements').upsert(achievementRows)
    if (achErr) throw achErr
  }

  const keptProjectIds = baseProjectRows.map((p) => p.id)
  const removedProjectIds = (oldProjects ?? []).map((p) => p.id).filter((id) => !keptProjectIds.includes(id))
  if (removedProjectIds.length) {
    const { error } = await client.from('projects').delete().eq('user_id', userId).in('id', removedProjectIds)
    if (error) throw error
  }

  const keptAchievementIds = achievementRows.map((a) => a.id)
  const removedAchievementIds = (oldAchievements ?? []).map((a) => a.id).filter((id) => !keptAchievementIds.includes(id))
  if (removedAchievementIds.length) {
    const { error } = await client.from('achievements').delete().eq('user_id', userId).in('id', removedAchievementIds)
    if (error) throw error
  }

  const updatedDraft: PortfolioDraft = {
    ...draft,
    projects: draft.projects.map((p, idx) => {
      const id = [...projectIndexById].find(([, rowIdx]) => rowIdx === idx)?.[0]
      return id ? { ...p, id } : p
    }),
    achievements: draft.achievements.map((a, idx) => {
      const id = [...achievementIndexById].find(([, rowIdx]) => rowIdx === idx)?.[0]
      return id ? { ...a, id } : a
    }),
  }

  return { updatedDraft, slug }
}

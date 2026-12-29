import { supabase } from './supabase'

export type JoinRequestStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn'
export type ProjectUpdateType = 'milestone' | 'progress' | 'demo' | 'blocker'
export type ConnectionStatus = 'pending' | 'accepted' | 'declined'

export type LinkedProjectMember = {
  id: string
  project_id: string
  profile_id: string | null
  display_name: string
  role: string
  contribution: string
  is_lead: boolean
  created_at: string
}

export type ProjectJoinRequest = {
  id: string
  project_id: string
  applicant_id: string
  desired_role: string
  message: string
  status: JoinRequestStatus
  created_at: string
}

export type ProjectUpdate = {
  id: string
  project_id: string
  author_id: string
  update_type: ProjectUpdateType
  title: string
  body: string
  created_at: string
}

export type MemberConnection = {
  id: string
  requester_id: string
  addressee_id: string
  status: ConnectionStatus
  created_at: string
}

export type ContributionSummary = {
  postCount: number
  solvedAnswers: number
  collaboratedProjects: { project_id: string; title: string; role: string }[]
}

/* ============================================================================
   Linked Project Members
   ============================================================================ */

export async function fetchProjectMembers(projectId: string): Promise<LinkedProjectMember[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('project_members')
    .select('id, project_id, profile_id, display_name, role, contribution, is_lead, created_at')
    .eq('project_id', projectId)
    .order('is_lead', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as LinkedProjectMember[]
}

/* ============================================================================
   Join Requests
   ============================================================================ */

export async function fetchProjectJoinRequests(projectId: string): Promise<ProjectJoinRequest[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('project_join_requests')
    .select('id, project_id, applicant_id, desired_role, message, status, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ProjectJoinRequest[]
}

export async function fetchMyJoinRequest(
  projectId: string,
  userId: string,
): Promise<ProjectJoinRequest | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('project_join_requests')
    .select('id, project_id, applicant_id, desired_role, message, status, created_at')
    .eq('project_id', projectId)
    .eq('applicant_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as ProjectJoinRequest | null) ?? null
}

export async function submitJoinRequest(input: {
  projectId: string
  applicantId: string
  desiredRole: string
  message: string
}): Promise<ProjectJoinRequest> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('project_join_requests')
    .insert({
      project_id: input.projectId,
      applicant_id: input.applicantId,
      desired_role: input.desiredRole.trim() || 'Contributor',
      message: input.message.trim(),
      status: 'pending',
    })
    .select('id, project_id, applicant_id, desired_role, message, status, created_at')
    .single()
  if (error) throw error
  return data as ProjectJoinRequest
}

export async function withdrawJoinRequest(requestId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('project_join_requests')
    .update({ status: 'withdrawn' })
    .eq('id', requestId)
  if (error) throw error
}

export async function respondToJoinRequest(
  requestId: string,
  decision: 'accepted' | 'declined',
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('respond_to_join_request', {
    p_request_id: requestId,
    p_decision: decision,
  })
  if (error) throw error
}

/* ============================================================================
   Project Timeline Updates
   ============================================================================ */

export async function fetchProjectUpdates(projectId: string): Promise<ProjectUpdate[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('project_updates')
    .select('id, project_id, author_id, update_type, title, body, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ProjectUpdate[]
}

export async function createProjectUpdate(input: {
  projectId: string
  authorId: string
  updateType: ProjectUpdateType
  title: string
  body: string
}): Promise<ProjectUpdate> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('project_updates')
    .insert({
      project_id: input.projectId,
      author_id: input.authorId,
      update_type: input.updateType,
      title: input.title.trim(),
      body: input.body.trim(),
    })
    .select('id, project_id, author_id, update_type, title, body, created_at')
    .single()
  if (error) throw error
  return data as ProjectUpdate
}

export async function deleteProjectUpdate(updateId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('project_updates').delete().eq('id', updateId)
  if (error) throw error
}

/* ============================================================================
   Member Connections
   ============================================================================ */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function fetchConnectionBetween(
  myUserId: string,
  otherUserId: string,
): Promise<MemberConnection | null> {
  if (!supabase || myUserId === otherUserId) return null
  if (!UUID_RE.test(myUserId) || !UUID_RE.test(otherUserId)) return null
  const { data, error } = await supabase
    .from('connections')
    .select('id, requester_id, addressee_id, status, created_at')
    .or(
      `and(requester_id.eq.${myUserId},addressee_id.eq.${otherUserId}),and(requester_id.eq.${otherUserId},addressee_id.eq.${myUserId})`,
    )
    .maybeSingle()
  if (error) throw error
  return (data as MemberConnection | null) ?? null
}

export async function sendConnectionRequest(requesterId: string, addresseeId: string): Promise<MemberConnection> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('connections')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' })
    .select('id, requester_id, addressee_id, status, created_at')
    .single()
  if (error) throw error
  return data as MemberConnection
}

export async function respondToConnection(connectionId: string, status: 'accepted' | 'declined'): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('connections')
    .update({ status })
    .eq('id', connectionId)
  if (error) throw error
}

export async function removeConnection(connectionId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('connections').delete().eq('id', connectionId)
  if (error) throw error
}

/* ============================================================================
   Contribution History Summary (public read-only aggregation)
   ============================================================================ */

export async function fetchMemberContributions(profileId: string): Promise<ContributionSummary> {
  if (!supabase) return { postCount: 0, solvedAnswers: 0, collaboratedProjects: [] }

  const [postsRes, acceptedRes, memberRes] = await Promise.all([
    supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', profileId)
      .eq('status', 'published'),
    supabase
      .from('posts')
      .select('id, accepted_comment_id')
      .eq('status', 'published')
      .not('accepted_comment_id', 'is', null)
      .limit(500),
    supabase
      .from('project_members')
      .select('project_id, role, projects(title)')
      .eq('profile_id', profileId),
  ])

  if (postsRes.error) throw postsRes.error
  if (acceptedRes.error) throw acceptedRes.error
  if (memberRes.error) throw memberRes.error

  let solvedAnswers = 0
  const acceptedIds = ((acceptedRes.data ?? []) as { accepted_comment_id: string | null }[])
    .map((row) => row.accepted_comment_id)
    .filter((v): v is string => Boolean(v))

  if (acceptedIds.length > 0) {
    const solvedRes = await supabase
      .from('comments')
      .select('id', { count: 'exact', head: true })
      .eq('author_id', profileId)
      .eq('status', 'published')
      .in('id', acceptedIds.slice(0, 150))
    if (solvedRes.error) throw solvedRes.error
    solvedAnswers = solvedRes.count ?? 0
  }

  const collaboratedProjects = ((memberRes.data ?? []) as {
    project_id: string
    role: string
    projects: { title?: string } | { title?: string }[] | null
  }[])
    .map((row) => {
      const proj = Array.isArray(row.projects) ? row.projects[0] : row.projects
      return {
        project_id: row.project_id,
        title: proj?.title ?? 'Community project',
        role: row.role,
      }
    })

  return {
    postCount: postsRes.count ?? 0,
    solvedAnswers,
    collaboratedProjects,
  }
}

export function getUpdateTypeLabel(type: ProjectUpdateType): string {
  switch (type) {
    case 'milestone': return 'Milestone'
    case 'demo': return 'Demo'
    case 'blocker': return 'Blocker'
    default: return 'Progress'
  }
}

export function getUpdateTypeClass(type: ProjectUpdateType): string {
  switch (type) {
    case 'milestone': return 'tag tag-green'
    case 'demo': return 'tag tag-cyan'
    case 'blocker': return 'tag tag-terracotta'
    default: return 'tag tag-amber'
  }
}

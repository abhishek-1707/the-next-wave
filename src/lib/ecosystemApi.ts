import { supabase } from './supabase'
import { appendAuditLog } from './trustAdminApi'

export type MentorAvailability = 'open' | 'limited' | 'paused'
export type MentorFormat = 'async' | 'call' | 'both'
export type MentorshipStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'completed'

export type MentorProfileRow = {
  user_id: string
  expertise_topics: string[]
  availability: MentorAvailability
  preferred_format: MentorFormat
  bio: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type MentorshipRequestRow = {
  id: string
  mentor_id: string
  mentee_id: string
  topic: string
  goal: string
  status: MentorshipStatus
  mentor_note: string
  created_at: string
  updated_at: string
}

export type OrganizationType = 'college' | 'club' | 'startup' | 'community' | 'company' | 'nonprofit'

export type OrganizationRow = {
  id: string
  slug: string
  name: string
  org_type: OrganizationType
  description: string
  website_url: string | null
  logo_url: string | null
  location: string
  is_verified: boolean
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type OrganizationMemberRow = {
  organization_id: string
  user_id: string
  role: 'owner' | 'admin' | 'member'
  created_at: string
}

export type OpportunityType =
  | 'internship'
  | 'job'
  | 'open_source'
  | 'research'
  | 'fellowship'
  | 'volunteering'
  | 'grant'

export type WorkMode = 'remote' | 'hybrid' | 'onsite'
export type OpportunityStatus = 'draft' | 'open' | 'closed' | 'archived'

export type OpportunityRow = {
  id: string
  organization_id: string | null
  title: string
  organization_name: string
  description: string
  opportunity_type: OpportunityType
  work_mode: WorkMode
  location: string
  eligibility: string
  topics: string[]
  source_url: string
  deadline: string | null
  stipend_or_pay: string
  status: OpportunityStatus
  is_featured: boolean
  created_by: string | null
  created_at: string
}

export type NewOpportunityInput = {
  organization_id?: string | null
  title: string
  organization_name: string
  description: string
  opportunity_type: OpportunityType
  work_mode: WorkMode
  location: string
  eligibility: string
  topics: string[]
  source_url: string
  deadline: string | null
  stipend_or_pay: string
  status: OpportunityStatus
  is_featured: boolean
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function slugifyOrgName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '')
  return base || `org-${crypto.randomUUID().slice(0, 6)}`
}

/* ============================================================================
   Mentorship
   ============================================================================ */

export async function fetchActiveMentors(): Promise<MentorProfileRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('mentor_profiles')
    .select('*')
    .eq('is_active', true)
    .order('updated_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as MentorProfileRow[]
}

export async function fetchMyMentorProfile(userId: string): Promise<MentorProfileRow | null> {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('mentor_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return (data ?? null) as MentorProfileRow | null
}

export async function saveMyMentorProfile(input: {
  userId: string
  expertise_topics: string[]
  availability: MentorAvailability
  preferred_format: MentorFormat
  bio: string
  is_active: boolean
}): Promise<MentorProfileRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('mentor_profiles')
    .upsert({
      user_id: input.userId,
      expertise_topics: input.expertise_topics,
      availability: input.availability,
      preferred_format: input.preferred_format,
      bio: input.bio.trim(),
      is_active: input.is_active,
    })
    .select('*')
    .single()

  if (error) throw error
  return data as MentorProfileRow
}

export async function fetchMyMentorshipRequests(userId: string): Promise<MentorshipRequestRow[]> {
  if (!supabase || !userId || !UUID_RE.test(userId)) return []
  const { data, error } = await supabase
    .from('mentorship_requests')
    .select('*')
    .or(`mentor_id.eq.${userId},mentee_id.eq.${userId}`)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as MentorshipRequestRow[]
}

export async function sendMentorshipRequest(input: {
  mentorId: string
  menteeId: string
  topic: string
  goal: string
}): Promise<MentorshipRequestRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('mentorship_requests')
    .insert({
      mentor_id: input.mentorId,
      mentee_id: input.menteeId,
      topic: input.topic.trim(),
      goal: input.goal.trim(),
      status: 'pending',
    })
    .select('*')
    .single()

  if (error) throw error
  return data as MentorshipRequestRow
}

export async function updateMentorshipRequest(
  requestId: string,
  status: MentorshipStatus,
  mentorNote?: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const payload: { status: MentorshipStatus; mentor_note?: string } = { status }
  if (typeof mentorNote === 'string') payload.mentor_note = mentorNote.trim()

  const { error } = await supabase
    .from('mentorship_requests')
    .update(payload)
    .eq('id', requestId)

  if (error) throw error
}

/* ============================================================================
   Organizations
   ============================================================================ */

export async function fetchOrganizations(includeInactive = false): Promise<OrganizationRow[]> {
  if (!supabase) return []
  let query = supabase
    .from('organizations')
    .select('id, slug, name, org_type, description, website_url, logo_url, location, is_verified, is_active, created_by, created_at, updated_at')
    .order('is_verified', { ascending: false })
    .order('name', { ascending: true })

  if (!includeInactive) {
    query = query.eq('is_active', true)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as OrganizationRow[]
}

export async function fetchOrganizationBySlug(slug: string): Promise<OrganizationRow | null> {
  if (!supabase || !slug) return null
  const { data, error } = await supabase
    .from('organizations')
    .select('id, slug, name, org_type, description, website_url, logo_url, location, is_verified, is_active, created_by, created_at, updated_at')
    .eq('slug', slug)
    .maybeSingle()

  if (error) throw error
  return (data ?? null) as OrganizationRow | null
}

export async function fetchOrganizationMembers(orgId: string): Promise<OrganizationMemberRow[]> {
  if (!supabase || !orgId) return []
  const { data, error } = await supabase
    .from('organization_members')
    .select('*')
    .eq('organization_id', orgId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as OrganizationMemberRow[]
}

export async function createOrganization(input: {
  name: string
  org_type: OrganizationType
  description: string
  website_url?: string
  location: string
  createdBy: string
}): Promise<OrganizationRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const slug = slugifyOrgName(input.name)
  const { data, error } = await supabase
    .from('organizations')
    .insert({
      slug,
      name: input.name.trim(),
      org_type: input.org_type,
      description: input.description.trim(),
      website_url: input.website_url?.trim() || null,
      location: input.location.trim(),
      created_by: input.createdBy,
      is_verified: false,
      is_active: true,
    })
    .select('id, slug, name, org_type, description, website_url, logo_url, location, is_verified, is_active, created_by, created_at, updated_at')
    .single()

  if (error) throw error
  return data as OrganizationRow
}

export async function setOrganizationVerified(
  orgId: string,
  isVerified: boolean,
  actorId: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('organizations')
    .update({ is_verified: isVerified })
    .eq('id', orgId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Organization not found or you do not have permission to update it.')
  await appendAuditLog({
    actorId,
    action: isVerified ? 'organization_verified' : 'organization_unverified',
    targetType: 'organization',
    targetId: orgId,
    metadata: { is_verified: isVerified },
  })
}

export async function deleteOrganization(orgId: string, actorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('organizations')
    .delete()
    .eq('id', orgId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Organization not found or could not be deleted.')
  await appendAuditLog({
    actorId,
    action: 'organization_deleted',
    targetType: 'organization',
    targetId: orgId,
  })
}

/* ============================================================================
   Curated Opportunities & Bookmarks
   ============================================================================ */

export async function fetchOpenOpportunities(): Promise<OpportunityRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('opportunities')
    .select('id, organization_id, title, organization_name, description, opportunity_type, work_mode, location, eligibility, topics, source_url, deadline, stipend_or_pay, status, is_featured, created_by, created_at')
    .eq('status', 'open')
    .order('is_featured', { ascending: false })
    .order('deadline', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as OpportunityRow[]
}

export async function fetchAllOpportunitiesAdmin(): Promise<OpportunityRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('opportunities')
    .select('id, organization_id, title, organization_name, description, opportunity_type, work_mode, location, eligibility, topics, source_url, deadline, stipend_or_pay, status, is_featured, created_by, created_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as OpportunityRow[]
}

export async function fetchOpportunitiesByOrg(orgId: string): Promise<OpportunityRow[]> {
  if (!supabase || !orgId) return []
  const { data, error } = await supabase
    .from('opportunities')
    .select('id, organization_id, title, organization_name, description, opportunity_type, work_mode, location, eligibility, topics, source_url, deadline, stipend_or_pay, status, is_featured, created_by, created_at')
    .eq('organization_id', orgId)
    .eq('status', 'open')
    .order('deadline', { ascending: true, nullsFirst: false })

  if (error) throw error
  return (data ?? []) as OpportunityRow[]
}

export async function fetchMyOpportunityBookmarks(userId: string): Promise<Set<string>> {
  const set = new Set<string>()
  if (!supabase || !userId) return set
  const { data, error } = await supabase
    .from('opportunity_bookmarks')
    .select('opportunity_id')
    .eq('user_id', userId)

  if (error) throw error
  for (const row of (data ?? []) as { opportunity_id: string }[]) {
    set.add(row.opportunity_id)
  }
  return set
}

export async function toggleOpportunityBookmark(
  opportunityId: string,
  userId: string,
  shouldSave: boolean,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (shouldSave) {
    const { error } = await supabase
      .from('opportunity_bookmarks')
      .upsert({ user_id: userId, opportunity_id: opportunityId })
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('opportunity_bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('opportunity_id', opportunityId)
    if (error) throw error
  }
}

export async function createOpportunity(
  input: NewOpportunityInput,
  actorId: string,
  logAudit = true,
): Promise<OpportunityRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('opportunities')
    .insert({
      organization_id: input.organization_id || null,
      title: input.title.trim(),
      organization_name: input.organization_name.trim(),
      description: input.description.trim(),
      opportunity_type: input.opportunity_type,
      work_mode: input.work_mode,
      location: input.location.trim(),
      eligibility: input.eligibility.trim() || 'Open to eligible students and builders',
      topics: input.topics,
      source_url: input.source_url.trim(),
      deadline: input.deadline || null,
      stipend_or_pay: input.stipend_or_pay.trim(),
      status: input.status,
      is_featured: input.is_featured,
      created_by: actorId,
    })
    .select('id, organization_id, title, organization_name, description, opportunity_type, work_mode, location, eligibility, topics, source_url, deadline, stipend_or_pay, status, is_featured, created_by, created_at')
    .single()

  if (error) throw error
  const row = data as OpportunityRow
  if (logAudit) {
    await appendAuditLog({
      actorId,
      action: 'opportunity_created',
      targetType: 'opportunity',
      targetId: row.id,
      metadata: { title: row.title, opportunity_type: row.opportunity_type },
    })
  }
  return row
}

export async function deleteOpportunity(id: string, actorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('opportunities')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Opportunity not found or could not be deleted.')
  await appendAuditLog({
    actorId,
    action: 'opportunity_deleted',
    targetType: 'opportunity',
    targetId: id,
  })
}

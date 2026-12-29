import { supabase } from './supabase'

export type UserRole = 'admin' | 'moderator' | 'event_organizer' | 'mentor' | 'organization'

export type MyRolesSummary = {
  roles: UserRole[]
  isAdmin: boolean
  isModerator: boolean
}

export type VerificationLevel = 'profile_verified' | 'org_verified'

export type VerificationEvidenceType =
  | 'college_id'
  | 'github_portfolio'
  | 'work_email'
  | 'organization_doc'
  | 'community_vouch'
  | 'other'

export type VerificationStatus = 'pending' | 'approved' | 'rejected'

export type VerificationRequestRow = {
  id: string
  user_id: string
  requested_level: VerificationLevel
  evidence_type: VerificationEvidenceType
  evidence_path: string
  notes: string
  status: VerificationStatus
  reviewer_note: string
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export type NotificationKind =
  | 'join_request'
  | 'join_decision'
  | 'connection'
  | 'comment_reply'
  | 'verification'
  | 'mentorship'
  | 'organization'
  | 'system'

export type NotificationRow = {
  id: string
  user_id: string
  kind: NotificationKind
  title: string
  body: string
  href: string
  is_read: boolean
  created_at: string
}

export type NotificationPreferences = {
  join_requests: boolean
  connections: boolean
  replies: boolean
  verification: boolean
  events: boolean
}

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed'

export type ReportRow = {
  id: string
  reporter_id: string
  target_type: 'post' | 'comment' | 'profile' | 'project'
  target_id: string
  reason: 'spam' | 'harassment' | 'plagiarism' | 'unsafe_link' | 'off_topic' | 'other'
  details: string
  status: ReportStatus
  created_at: string
  updated_at: string
}

export type AuditLogRow = {
  id: string
  actor_id: string | null
  action: string
  target_type: string
  target_id: string
  metadata: Record<string, unknown>
  created_at: string
}

export type AdminEventRow = {
  id: string
  title: string
  description: string
  event_type: string
  format: 'online' | 'in_person' | 'hybrid'
  organizer: string
  location: string
  start_at: string | null
  registration_deadline: string | null
  eligibility: string
  registration_url: string | null
  cta_label: string
  is_featured: boolean
  status: 'draft' | 'published' | 'cancelled'
  created_at: string
}

export type NewAdminEventInput = {
  title: string
  description: string
  event_type: 'hackathon' | 'workshop' | 'webinar' | 'meetup' | 'competition' | 'community_session' | 'mentorship'
  format: 'online' | 'in_person' | 'hybrid'
  organizer: string
  location: string
  start_at: string | null
  registration_deadline: string | null
  eligibility: string
  registration_url: string | null
  cta_label: string
  is_featured: boolean
  status: 'draft' | 'published' | 'cancelled'
}

export type AdminResourceRow = {
  id: string
  title: string
  description: string
  topic: string
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels'
  resource_type: 'roadmap' | 'course' | 'docs' | 'sheet' | 'guide' | 'video' | 'repo'
  url: string
  is_featured: boolean
  sort_order: number
  is_published: boolean
  created_at: string
}

export type NewAdminResourceInput = {
  title: string
  description: string
  topic: string
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels'
  resource_type: 'roadmap' | 'course' | 'docs' | 'sheet' | 'guide' | 'video' | 'repo'
  url: string
  is_featured: boolean
  sort_order: number
}

const ALLOWED_EVIDENCE_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf'])
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024 // Matches private verification-docs bucket limit (5 MB)

function extensionForEvidenceMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/png': return 'png'
    case 'application/pdf': return 'pdf'
    default: return 'jpg'
  }
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  join_requests: true,
  connections: true,
  replies: true,
  verification: true,
  events: true,
}

/* ============================================================================
   Roles
   ============================================================================ */

export async function checkMyRoles(userId: string): Promise<MyRolesSummary> {
  if (!supabase || !userId) {
    return { roles: [], isAdmin: false, isModerator: false }
  }

  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)

  if (error) throw error
  const roles = ((data ?? []) as { role: UserRole }[]).map((row) => row.role)
  return {
    roles,
    isAdmin: roles.includes('admin'),
    isModerator: roles.includes('moderator') || roles.includes('admin'),
  }
}

/* ============================================================================
   Private Verification Evidence Storage & Requests
   ============================================================================ */

export async function uploadVerificationEvidence(userId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!ALLOWED_EVIDENCE_TYPES.has(file.type)) {
    throw new Error('Evidence must be a JPEG, PNG, or PDF file (SVGs are not allowed).')
  }
  if (file.size === 0) {
    throw new Error('The selected evidence file is empty.')
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    throw new Error('Verification files must be 5 MB or smaller.')
  }

  const ext = extensionForEvidenceMime(file.type)
  const path = `${userId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from('verification-docs')
    .upload(path, file, {
      contentType: file.type,
      cacheControl: '0',
      upsert: false,
    })

  if (error) throw error
  return path
}

export async function createVerificationSignedUrl(path: string, expiresIn = 120): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!path || /(^|\/)\.\.(\/|$)/.test(path) || path.includes('\\')) {
    throw new Error('Invalid verification evidence path.')
  }
  const { data, error } = await supabase.storage
    .from('verification-docs')
    .createSignedUrl(path, expiresIn)

  if (error) throw error
  if (!data?.signedUrl) throw new Error('Could not generate a temporary signed URL.')
  return data.signedUrl
}

export async function submitVerificationRequest(input: {
  userId: string
  requestedLevel: VerificationLevel
  evidenceType: VerificationEvidenceType
  evidencePath: string
  notes: string
}): Promise<VerificationRequestRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('verification_requests')
    .insert({
      user_id: input.userId,
      requested_level: input.requestedLevel,
      evidence_type: input.evidenceType,
      evidence_path: input.evidencePath,
      notes: input.notes.trim(),
      status: 'pending',
    })
    .select('*')
    .single()

  if (error) throw error
  return data as VerificationRequestRow
}

export async function fetchMyVerificationRequests(userId: string): Promise<VerificationRequestRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('verification_requests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as VerificationRequestRow[]
}

export async function fetchAllVerificationRequests(): Promise<VerificationRequestRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('verification_requests')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as VerificationRequestRow[]
}

export async function reviewVerificationRequest(
  requestId: string,
  decision: 'approved' | 'rejected',
  reviewerNote = '',
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('review_verification_request', {
    p_request_id: requestId,
    p_decision: decision,
    p_reviewer_note: reviewerNote.trim(),
  })
  if (error) throw error
}

/* ============================================================================
   Notifications & Preferences
   ============================================================================ */

export async function fetchMyNotifications(userId: string, limit = 50): Promise<NotificationRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as NotificationRow[]
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  if (!supabase || !userId) return 0
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) return 0
  return count ?? 0
}

export async function markNotificationRead(notificationId: string, userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) throw error
}

export async function deleteNotification(notificationId: string, userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function fetchNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  if (!supabase) return { ...DEFAULT_NOTIFICATION_PREFS }
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('join_requests, connections, replies, verification, events')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  if (!data) return { ...DEFAULT_NOTIFICATION_PREFS }
  return data as NotificationPreferences
}

export async function saveNotificationPreferences(
  userId: string,
  prefs: NotificationPreferences,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('notification_preferences')
    .upsert({
      user_id: userId,
      join_requests: prefs.join_requests,
      connections: prefs.connections,
      replies: prefs.replies,
      verification: prefs.verification,
      events: prefs.events,
    })

  if (error) throw error
}

/* ============================================================================
   Moderation Reports & Audit Logs
   ============================================================================ */

export async function appendAuditLog(entry: {
  actorId: string
  action: string
  targetType: string
  targetId: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('audit_logs').insert({
    actor_id: entry.actorId,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId,
    metadata: entry.metadata ?? {},
  })
  if (error) throw error
}

export async function fetchAllReports(): Promise<ReportRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as ReportRow[]
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus,
  actorId: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('reports')
    .update({ status })
    .eq('id', reportId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('Report not found or you do not have permission to update it.')
  await appendAuditLog({
    actorId,
    action: `report_${status}`,
    targetType: 'report',
    targetId: reportId,
    metadata: { status },
  })
}

export async function fetchAuditLogs(limit = 60): Promise<AuditLogRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as AuditLogRow[]
}

/* ============================================================================
   Admin Events & Learning Resources CRUD
   ============================================================================ */

export async function fetchAdminEvents(): Promise<AdminEventRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('events')
    .select('id, title, description, event_type, format, organizer, location, start_at, registration_deadline, eligibility, registration_url, cta_label, is_featured, status, created_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as AdminEventRow[]
}

export async function createAdminEvent(input: NewAdminEventInput, actorId: string): Promise<AdminEventRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('events')
    .insert({
      title: input.title.trim(),
      description: input.description.trim(),
      event_type: input.event_type,
      format: input.format,
      organizer: input.organizer.trim() || 'The Next Wave',
      location: input.location.trim(),
      start_at: input.start_at || null,
      registration_deadline: input.registration_deadline || null,
      eligibility: input.eligibility.trim() || 'Open to all',
      registration_url: input.registration_url?.trim() || null,
      cta_label: input.cta_label.trim() || 'Learn more',
      is_featured: input.is_featured,
      status: input.status,
      created_by: actorId,
    })
    .select('id, title, description, event_type, format, organizer, location, start_at, registration_deadline, eligibility, registration_url, cta_label, is_featured, status, created_at')
    .single()

  if (error) throw error
  const row = data as AdminEventRow
  await appendAuditLog({
    actorId,
    action: 'event_created',
    targetType: 'event',
    targetId: row.id,
    metadata: { title: row.title, status: row.status },
  })
  return row
}

export async function deleteAdminEvent(eventId: string, actorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('events')
    .delete()
    .eq('id', eventId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Event not found or could not be deleted.')
  await appendAuditLog({
    actorId,
    action: 'event_deleted',
    targetType: 'event',
    targetId: eventId,
  })
}

export async function fetchAdminResources(): Promise<AdminResourceRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('learning_resources')
    .select('id, title, description, topic, level, resource_type, url, is_featured, sort_order, is_published, created_at')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as AdminResourceRow[]
}

export async function createAdminResource(input: NewAdminResourceInput, actorId: string): Promise<AdminResourceRow> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('learning_resources')
    .insert({
      title: input.title.trim(),
      description: input.description.trim(),
      topic: input.topic.trim(),
      level: input.level,
      resource_type: input.resource_type,
      url: input.url.trim(),
      is_featured: input.is_featured,
      sort_order: Number.isFinite(input.sort_order) ? input.sort_order : 0,
      is_published: true,
      created_by: actorId,
    })
    .select('id, title, description, topic, level, resource_type, url, is_featured, sort_order, is_published, created_at')
    .single()

  if (error) throw error
  const row = data as AdminResourceRow
  await appendAuditLog({
    actorId,
    action: 'resource_created',
    targetType: 'learning_resource',
    targetId: row.id,
    metadata: { title: row.title, topic: row.topic },
  })
  return row
}

export async function deleteAdminResource(resourceId: string, actorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('learning_resources')
    .delete()
    .eq('id', resourceId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Learning resource not found or could not be deleted.')
  await appendAuditLog({
    actorId,
    action: 'resource_deleted',
    targetType: 'learning_resource',
    targetId: resourceId,
  })
}

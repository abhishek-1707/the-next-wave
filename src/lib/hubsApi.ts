import { supabase } from './supabase'

export type EventRsvpStatus = 'interested' | 'going'
export type LearningProgressStatus = 'saved' | 'in_progress' | 'done'

export type PublicEvent = {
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
  banner_url: string | null
  cta_label: string
  is_featured: boolean
  discussion_post_id?: string | null
}

export type EventRsvpCounts = {
  interested_count: number
  going_count: number
}

export type PublicLearningResource = {
  id: string
  title: string
  description: string
  topic: string
  level: string
  resource_type: string
  url: string
  is_featured: boolean
  sort_order: number
}

export type SearchHit = {
  entity_type: 'member' | 'project' | 'post' | 'event' | 'resource' | 'opportunity' | 'organization'
  entity_id: string
  title: string
  subtitle: string
  href: string
  rank: number
}

export async function fetchPublishedEvents(): Promise<PublicEvent[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('events')
    .select('id, title, description, event_type, format, organizer, location, start_at, registration_deadline, eligibility, registration_url, banner_url, cta_label, is_featured, discussion_post_id')
    .eq('status', 'published')
    .order('is_featured', { ascending: false })
    .order('start_at', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as PublicEvent[]
}

export async function fetchEventRsvpCounts(eventIds: string[]): Promise<Map<string, EventRsvpCounts>> {
  const map = new Map<string, EventRsvpCounts>()
  if (!supabase || eventIds.length === 0) return map

  const { data, error } = await supabase.rpc('get_event_rsvp_counts', { p_event_ids: eventIds })
  if (error) throw error

  for (const row of (data ?? []) as { event_id: string; interested_count: number; going_count: number }[]) {
    map.set(row.event_id, {
      interested_count: Number(row.interested_count ?? 0),
      going_count: Number(row.going_count ?? 0),
    })
  }
  return map
}

export async function fetchMyEventRsvps(userId: string): Promise<Map<string, EventRsvpStatus>> {
  const map = new Map<string, EventRsvpStatus>()
  if (!supabase) return map

  const { data, error } = await supabase
    .from('event_rsvps')
    .select('event_id, rsvp_status')
    .eq('user_id', userId)

  if (error) throw error
  for (const row of (data ?? []) as { event_id: string; rsvp_status: EventRsvpStatus }[]) {
    map.set(row.event_id, row.rsvp_status)
  }
  return map
}

export async function setEventRsvp(
  eventId: string,
  userId: string,
  status: EventRsvpStatus | null,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')

  if (status === null) {
    const { error } = await supabase
      .from('event_rsvps')
      .delete()
      .eq('event_id', eventId)
      .eq('user_id', userId)
    if (error) throw error
    return
  }

  const { error } = await supabase
    .from('event_rsvps')
    .upsert({ event_id: eventId, user_id: userId, rsvp_status: status })
  if (error) throw error
}

export async function fetchLearningResources(): Promise<PublicLearningResource[]> {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('learning_resources')
    .select('id, title, description, topic, level, resource_type, url, is_featured, sort_order')
    .eq('is_published', true)
    .order('is_featured', { ascending: false })
    .order('sort_order', { ascending: true })

  if (error) throw error
  return (data ?? []) as PublicLearningResource[]
}

export async function fetchMyLearningProgress(userId: string): Promise<Map<string, LearningProgressStatus>> {
  const map = new Map<string, LearningProgressStatus>()
  if (!supabase) return map

  const { data, error } = await supabase
    .from('user_learning_progress')
    .select('resource_id, status')
    .eq('user_id', userId)

  if (error) throw error
  for (const row of (data ?? []) as { resource_id: string; status: LearningProgressStatus }[]) {
    map.set(row.resource_id, row.status)
  }
  return map
}

export async function setLearningProgress(
  resourceId: string,
  userId: string,
  status: LearningProgressStatus | null,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')

  if (status === null) {
    const { error } = await supabase
      .from('user_learning_progress')
      .delete()
      .eq('resource_id', resourceId)
      .eq('user_id', userId)
    if (error) throw error
    return
  }

  const { error } = await supabase
    .from('user_learning_progress')
    .upsert({ resource_id: resourceId, user_id: userId, status })
  if (error) throw error
}

export async function searchCommunity(query: string, limit = 24): Promise<SearchHit[]> {
  if (!supabase || !query.trim()) return []
  const { data, error } = await supabase.rpc('search_community', {
    p_query: query.trim(),
    p_limit: limit,
  })
  if (error) throw error
  return (data ?? []) as SearchHit[]
}

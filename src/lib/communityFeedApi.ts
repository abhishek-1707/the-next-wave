import { supabase } from './supabase'

export type PostType = 'discussion' | 'question' | 'showcase' | 'announcement'
export type ReactionKind = 'like' | 'helpful' | 'celebrate'
export type ReportTargetType = 'post' | 'comment' | 'profile' | 'project'
export type ReportReason = 'spam' | 'harassment' | 'plagiarism' | 'unsafe_link' | 'off_topic' | 'other'

export type Community = {
  id: string
  slug: string
  name: string
  description: string
  sort_order: number
}

export type CommunityStats = {
  member_count: number
  post_count: number
}

export type CommunityPost = {
  id: string
  community_id: string
  author_id: string
  post_type: PostType
  title: string
  body: string
  accepted_comment_id: string | null
  visibility: 'public' | 'members'
  is_pinned: boolean
  created_at: string
}

export type PostComment = {
  id: string
  post_id: string
  parent_id: string | null
  author_id: string
  body: string
  created_at: string
}

export type ReactionCountMap = Record<ReactionKind, number>

export const EMPTY_REACTIONS: ReactionCountMap = {
  like: 0,
  helpful: 0,
  celebrate: 0,
}

export async function fetchCommunities(): Promise<Community[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('communities')
    .select('id, slug, name, description, sort_order')
    .eq('is_active', true)
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as Community[]
}

export async function fetchCommunityStats(ids: string[]): Promise<Map<string, CommunityStats>> {
  const map = new Map<string, CommunityStats>()
  if (!supabase || ids.length === 0) return map
  const { data, error } = await supabase.rpc('get_community_stats', { p_community_ids: ids })
  if (error) throw error
  for (const row of (data ?? []) as { community_id: string; member_count: number; post_count: number }[]) {
    map.set(row.community_id, {
      member_count: Number(row.member_count ?? 0),
      post_count: Number(row.post_count ?? 0),
    })
  }
  return map
}

export async function fetchMyCommunityIds(userId: string): Promise<Set<string>> {
  const set = new Set<string>()
  if (!supabase) return set
  const { data, error } = await supabase
    .from('community_members')
    .select('community_id')
    .eq('user_id', userId)
  if (error) throw error
  for (const row of (data ?? []) as { community_id: string }[]) {
    set.add(row.community_id)
  }
  return set
}

export async function toggleCommunityMembership(
  communityId: string,
  userId: string,
  join: boolean,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (join) {
    const { error } = await supabase
      .from('community_members')
      .insert({ community_id: communityId, user_id: userId, role: 'member' })
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('community_members')
      .delete()
      .eq('community_id', communityId)
      .eq('user_id', userId)
    if (error) throw error
  }
}

export async function fetchPosts(options: {
  communityId?: string
  postType?: PostType
  limit?: number
  offset?: number
} = {}): Promise<CommunityPost[]> {
  if (!supabase) return []
  const limit = options.limit ?? 20
  const offset = options.offset ?? 0

  let query = supabase
    .from('posts')
    .select('id, community_id, author_id, post_type, title, body, accepted_comment_id, visibility, is_pinned, created_at')
    .eq('status', 'published')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (options.communityId) query = query.eq('community_id', options.communityId)
  if (options.postType) query = query.eq('post_type', options.postType)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as CommunityPost[]
}

export async function fetchPostById(id: string): Promise<CommunityPost | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('posts')
    .select('id, community_id, author_id, post_type, title, body, accepted_comment_id, visibility, is_pinned, created_at')
    .eq('id', id)
    .eq('status', 'published')
    .maybeSingle()
  if (error) throw error
  return (data as CommunityPost | null) ?? null
}

export async function createPost(input: {
  communityId: string
  authorId: string
  postType: Exclude<PostType, 'announcement'>
  title: string
  body: string
  visibility: 'public' | 'members'
}): Promise<CommunityPost> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('posts')
    .insert({
      community_id: input.communityId,
      author_id: input.authorId,
      post_type: input.postType,
      title: input.title.trim(),
      body: input.body.trim(),
      visibility: input.visibility,
      status: 'published',
    })
    .select('id, community_id, author_id, post_type, title, body, accepted_comment_id, visibility, is_pinned, created_at')
    .single()
  if (error) throw error
  return data as CommunityPost
}

export async function deletePost(postId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('posts').delete().eq('id', postId)
  if (error) throw error
}

export async function setAcceptedComment(postId: string, commentId: string | null): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('posts')
    .update({ accepted_comment_id: commentId })
    .eq('id', postId)
  if (error) throw error
}

export async function fetchComments(postId: string): Promise<PostComment[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('comments')
    .select('id, post_id, parent_id, author_id, body, created_at')
    .eq('post_id', postId)
    .eq('status', 'published')
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as PostComment[]
}

export async function createComment(input: {
  postId: string
  authorId: string
  body: string
  parentId?: string | null
}): Promise<PostComment> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('comments')
    .insert({
      post_id: input.postId,
      author_id: input.authorId,
      body: input.body.trim(),
      parent_id: input.parentId ?? null,
      status: 'published',
    })
    .select('id, post_id, parent_id, author_id, body, created_at')
    .single()
  if (error) throw error
  return data as PostComment
}

export async function deleteComment(commentId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('comments').delete().eq('id', commentId)
  if (error) throw error
}

export async function fetchReactionCounts(
  targetType: 'post' | 'comment',
  targetIds: string[],
): Promise<Map<string, ReactionCountMap>> {
  const map = new Map<string, ReactionCountMap>()
  if (!supabase || targetIds.length === 0) return map
  const { data, error } = await supabase.rpc('get_reaction_counts', {
    p_target_type: targetType,
    p_target_ids: targetIds,
  })
  if (error) throw error
  for (const row of (data ?? []) as { target_id: string; kind: ReactionKind; total: number }[]) {
    const existing = map.get(row.target_id) ?? { ...EMPTY_REACTIONS }
    existing[row.kind] = Number(row.total ?? 0)
    map.set(row.target_id, existing)
  }
  return map
}

export async function fetchMyReactions(
  userId: string,
  targetType: 'post' | 'comment',
  targetIds: string[],
): Promise<Map<string, Set<ReactionKind>>> {
  const map = new Map<string, Set<ReactionKind>>()
  if (!supabase || targetIds.length === 0) return map
  const { data, error } = await supabase
    .from('reactions')
    .select('target_id, kind')
    .eq('user_id', userId)
    .eq('target_type', targetType)
    .in('target_id', targetIds)
  if (error) throw error
  for (const row of (data ?? []) as { target_id: string; kind: ReactionKind }[]) {
    const set = map.get(row.target_id) ?? new Set<ReactionKind>()
    set.add(row.kind)
    map.set(row.target_id, set)
  }
  return map
}

export async function toggleReaction(input: {
  userId: string
  targetType: 'post' | 'comment'
  targetId: string
  kind: ReactionKind
  active: boolean
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (input.active) {
    const { error } = await supabase
      .from('reactions')
      .delete()
      .eq('user_id', input.userId)
      .eq('target_type', input.targetType)
      .eq('target_id', input.targetId)
      .eq('kind', input.kind)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('reactions')
      .insert({
        user_id: input.userId,
        target_type: input.targetType,
        target_id: input.targetId,
        kind: input.kind,
      })
    if (error) throw error
  }
}

export async function fetchMyPostBookmarks(userId: string): Promise<Set<string>> {
  const set = new Set<string>()
  if (!supabase) return set
  const { data, error } = await supabase
    .from('bookmarks')
    .select('target_id')
    .eq('user_id', userId)
    .eq('target_type', 'post')
  if (error) throw error
  for (const row of (data ?? []) as { target_id: string }[]) {
    set.add(row.target_id)
  }
  return set
}

export async function togglePostBookmark(userId: string, postId: string, saved: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (saved) {
    const { error } = await supabase
      .from('bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('target_type', 'post')
      .eq('target_id', postId)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('bookmarks')
      .insert({ user_id: userId, target_type: 'post', target_id: postId })
    if (error) throw error
  }
}

export async function fetchMyBlockedUserIds(userId: string): Promise<Set<string>> {
  const set = new Set<string>()
  if (!supabase) return set
  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id')
    .eq('blocker_id', userId)
  if (error) throw error
  for (const row of (data ?? []) as { blocked_id: string }[]) {
    set.add(row.blocked_id)
  }
  return set
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('user_blocks')
    .insert({ blocker_id: blockerId, blocked_id: blockedId })
  if (error) throw error
}

export async function submitReport(input: {
  reporterId: string
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  details?: string
}): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('reports').insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason,
    details: (input.details ?? '').trim(),
    status: 'open',
  })
  if (error) throw error
}

export function getPostTypeLabel(postType: PostType): string {
  switch (postType) {
    case 'question': return 'Q&A'
    case 'showcase': return 'Showcase'
    case 'announcement': return 'Announcement'
    default: return 'Discussion'
  }
}

export function getPostTypeClass(postType: PostType): string {
  switch (postType) {
    case 'question': return 'tag tag-amber'
    case 'showcase': return 'tag tag-green'
    case 'announcement': return 'tag tag-terracotta'
    default: return 'tag tag-cyan'
  }
}

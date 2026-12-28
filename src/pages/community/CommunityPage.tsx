import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import { fetchPublicProfiles, type PublicProfile } from '../../lib/communityApi'
import {
  createPost,
  EMPTY_REACTIONS,
  fetchCommunities,
  fetchCommunityStats,
  fetchMyBlockedUserIds,
  fetchMyCommunityIds,
  fetchMyPostBookmarks,
  fetchMyReactions,
  fetchPosts,
  fetchReactionCounts,
  getPostTypeClass,
  getPostTypeLabel,
  toggleCommunityMembership,
  togglePostBookmark,
  toggleReaction,
  type Community,
  type CommunityPost,
  type CommunityStats,
  type PostType,
  type ReactionCountMap,
  type ReactionKind,
} from '../../lib/communityFeedApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

const PAGE_SIZE = 15

const TYPE_FILTERS: { value: 'all' | PostType | 'bookmarked'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'discussion', label: 'Discussions' },
  { value: 'question', label: 'Q&A' },
  { value: 'showcase', label: 'Showcases' },
  { value: 'announcement', label: 'Announcements' },
  { value: 'bookmarked', label: 'Saved' },
]

export default function CommunityPage({ user }: { user: User | null }) {
  const { slug } = useParams()
  const [communities, setCommunities] = useState<Community[]>([])
  const [stats, setStats] = useState<Map<string, CommunityStats>>(new Map())
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set())
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [reactionCounts, setReactionCounts] = useState<Map<string, ReactionCountMap>>(new Map())
  const [myReactions, setMyReactions] = useState<Map<string, Set<ReactionKind>>>(new Map())
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set())
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set())

  const [typeFilter, setTypeFilter] = useState<'all' | PostType | 'bookmarked'>('all')
  const [hasMore, setHasMore] = useState(false)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  const [composerOpen, setComposerOpen] = useState(false)
  const [postType, setPostType] = useState<Exclude<PostType, 'announcement'>>('discussion')
  const [postCommunityId, setPostCommunityId] = useState('')
  const [postTitle, setPostTitle] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postVisibility, setPostVisibility] = useState<'public' | 'members'>('public')
  const [isPosting, setIsPosting] = useState(false)

  const activeCommunity = useMemo(
    () => (slug ? communities.find((c) => c.slug === slug) ?? null : null),
    [communities, slug],
  )
  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const communitiesById = useMemo(() => new Map(communities.map((c) => [c.id, c])), [communities])

  // Initial load: communities, stats, profiles, user preferences
  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true

    Promise.all([
      fetchCommunities(),
      fetchPublicProfiles().catch(() => []),
      user ? fetchMyCommunityIds(user.id) : Promise.resolve(new Set<string>()),
      user ? fetchMyPostBookmarks(user.id) : Promise.resolve(new Set<string>()),
      user ? fetchMyBlockedUserIds(user.id) : Promise.resolve(new Set<string>()),
    ])
      .then(async ([commRows, profileRows, joined, saved, blocked]) => {
        if (!active) return
        setCommunities(commRows)
        setProfiles(profileRows)
        setJoinedIds(joined)
        setBookmarkedIds(saved)
        setBlockedIds(blocked)
        if (commRows.length > 0) {
          const statMap = await fetchCommunityStats(commRows.map((c) => c.id))
          if (active) setStats(statMap)
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load communities right now.'))
      })

    return () => { active = false }
  }, [user?.id])

  // Keep composer community synced with active route
  useEffect(() => {
    if (activeCommunity) setPostCommunityId(activeCommunity.id)
    else if (!postCommunityId && communities.length > 0) setPostCommunityId(communities[0].id)
  }, [activeCommunity, communities, postCommunityId])

  // Load posts when active topic or type filter changes
  useEffect(() => {
    if (!supabaseIsConfigured) return
    if (slug && communities.length > 0 && !activeCommunity) {
      setPosts([])
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    const dbType = typeFilter === 'all' || typeFilter === 'bookmarked' ? undefined : typeFilter
    fetchPosts({ communityId: activeCommunity?.id, postType: dbType, limit: PAGE_SIZE, offset: 0 })
      .then(async (rows) => {
        if (!active) return
        setPosts(rows)
        setHasMore(rows.length === PAGE_SIZE)
        const ids = rows.map((p) => p.id)
        const [counts, mine] = await Promise.all([
          fetchReactionCounts('post', ids),
          user ? fetchMyReactions(user.id, 'post', ids) : Promise.resolve(new Map<string, Set<ReactionKind>>()),
        ])
        if (!active) return
        setReactionCounts(counts)
        setMyReactions(mine)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load community posts.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [activeCommunity, communities.length, slug, typeFilter, user?.id])

  const visiblePosts = useMemo(() => {
    return posts.filter((post) => {
      if (blockedIds.has(post.author_id)) return false
      if (typeFilter === 'bookmarked' && !bookmarkedIds.has(post.id)) return false
      return true
    })
  }, [blockedIds, bookmarkedIds, posts, typeFilter])

  async function loadMore() {
    const dbType = typeFilter === 'all' || typeFilter === 'bookmarked' ? undefined : typeFilter
    try {
      const more = await fetchPosts({
        communityId: activeCommunity?.id,
        postType: dbType,
        limit: PAGE_SIZE,
        offset: posts.length,
      })
      const combined = [...posts, ...more]
      setPosts(combined)
      setHasMore(more.length === PAGE_SIZE)
      const ids = more.map((p) => p.id)
      const [moreCounts, moreMine] = await Promise.all([
        fetchReactionCounts('post', ids),
        user ? fetchMyReactions(user.id, 'post', ids) : Promise.resolve(new Map<string, Set<ReactionKind>>()),
      ])
      setReactionCounts((prev) => new Map([...prev, ...moreCounts]))
      setMyReactions((prev) => new Map([...prev, ...moreMine]))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not load more posts.'))
    }
  }

  async function handleJoinToggle(communityId: string) {
    if (!user) return
    const isMember = joinedIds.has(communityId)
    try {
      await toggleCommunityMembership(communityId, user.id, !isMember)
      const next = new Set(joinedIds)
      if (isMember) next.delete(communityId)
      else next.add(communityId)
      setJoinedIds(next)
      const freshStats = await fetchCommunityStats(communities.map((c) => c.id))
      setStats(freshStats)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update membership.'))
    }
  }

  async function handleCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !postCommunityId) return
    setIsPosting(true)
    setError('')
    try {
      const created = await createPost({
        communityId: postCommunityId,
        authorId: user.id,
        postType,
        title: postTitle,
        body: postBody,
        visibility: postVisibility,
      })
      if (!activeCommunity || activeCommunity.id === created.community_id) {
        setPosts((prev) => [created, ...prev])
      }
      setPostTitle('')
      setPostBody('')
      setComposerOpen(false)
      const freshStats = await fetchCommunityStats(communities.map((c) => c.id))
      setStats(freshStats)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not publish your post.'))
    } finally {
      setIsPosting(false)
    }
  }

  async function handleReaction(postId: string, kind: ReactionKind) {
    if (!user) return
    const isActive = myReactions.get(postId)?.has(kind) ?? false
    try {
      await toggleReaction({ userId: user.id, targetType: 'post', targetId: postId, kind, active: isActive })
      const nextMine = new Map(myReactions)
      const set = new Set(nextMine.get(postId) ?? [])
      if (isActive) set.delete(kind)
      else set.add(kind)
      nextMine.set(postId, set)
      setMyReactions(nextMine)

      const counts = await fetchReactionCounts('post', [postId])
      setReactionCounts((prev) => {
        const merged = new Map(prev)
        merged.set(postId, counts.get(postId) ?? { ...EMPTY_REACTIONS })
        return merged
      })
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update reaction.'))
    }
  }

  async function handleBookmark(postId: string) {
    if (!user) return
    const isSaved = bookmarkedIds.has(postId)
    try {
      await togglePostBookmark(user.id, postId, isSaved)
      const next = new Set(bookmarkedIds)
      if (isSaved) next.delete(postId)
      else next.add(postId)
      setBookmarkedIds(next)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update bookmark.'))
    }
  }

  return (
    <section className="page-shell wrap">
      <div className="page-top-bar">
        <div className="page-intro">
          <p className="eyebrow">Community spaces</p>
          <h1>{activeCommunity ? activeCommunity.name : 'Discussions, Q&A & showcases.'}</h1>
          <p>
            {activeCommunity
              ? activeCommunity.description
              : 'Ask questions freely, share rough prototypes, teach what you know, and learn alongside Next Wave builders.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {activeCommunity && user && (
            <button
              type="button"
              className={`button button-sm ${joinedIds.has(activeCommunity.id) ? 'button-ghost' : 'button-secondary'}`}
              onClick={() => { void handleJoinToggle(activeCommunity.id) }}
            >
              {joinedIds.has(activeCommunity.id) ? '✓ Joined' : '+ Join topic'}
            </button>
          )}
          {user ? (
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={() => setComposerOpen((open) => !open)}
            >
              {composerOpen ? 'Close composer' : '+ New post'}
            </button>
          ) : (
            <Link to="/signin" className="button button-primary button-sm">
              Sign in to post →
            </Link>
          )}
        </div>
      </div>

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>{error}</p>}

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load the community feed"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to join topics and post discussions."
        />
      ) : (
        <div className="community-layout">
          {/* Topic sidebar */}
          <aside className="community-sidebar" aria-label="Topic communities">
            <span className="eyebrow" style={{ marginBottom: 2 }}>Topic spaces</span>
            <nav className="community-topic-list">
              <Link to="/community" className={`community-topic-link ${!slug ? 'active' : ''}`}>
                <span>All topics</span>
                <span className="community-topic-count">{communities.length}</span>
              </Link>
              {communities.map((comm) => {
                const commStats = stats.get(comm.id)
                const joined = joinedIds.has(comm.id)
                return (
                  <Link
                    key={comm.id}
                    to={`/community/${comm.slug}`}
                    className={`community-topic-link ${slug === comm.slug ? 'active' : ''}`}
                  >
                    <span>{joined ? `• ${comm.name}` : comm.name}</span>
                    <span className="community-topic-count">{commStats?.post_count ?? 0}</span>
                  </Link>
                )
              })}
            </nav>
            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <Link to="/guidelines" className="text-link" style={{ fontSize: 12.5 }}>
                Community guidelines →
              </Link>
            </div>
          </aside>

          {/* Main feed */}
          <div>
            {composerOpen && user && (
              <form className="post-composer" onSubmit={handleCreatePost}>
                <div className="form-grid-2">
                  <label className="field-label">
                    Topic community
                    <select
                      className="field-select"
                      value={postCommunityId}
                      onChange={(e) => setPostCommunityId(e.target.value)}
                      required
                    >
                      {communities.map((comm) => (
                        <option key={comm.id} value={comm.id}>{comm.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field-label">
                    Post type
                    <select
                      className="field-select"
                      value={postType}
                      onChange={(e) => setPostType(e.target.value as Exclude<PostType, 'announcement'>)}
                    >
                      <option value="discussion">Discussion</option>
                      <option value="question">Question (Q&amp;A)</option>
                      <option value="showcase">Project showcase / feedback</option>
                    </select>
                  </label>
                </div>

                <label className="field-label">
                  Title
                  <input
                    className="field-input"
                    required
                    minLength={3}
                    maxLength={160}
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="What are you working on or asking about?"
                  />
                </label>

                <label className="field-label">
                  Details
                  <textarea
                    className="field-textarea"
                    rows={5}
                    required
                    maxLength={5000}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder="Share context, what you've tried, or what feedback would help. Follow the community guidelines."
                  />
                </label>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <select
                    className="field-select"
                    style={{ width: 'auto' }}
                    aria-label="Post visibility"
                    value={postVisibility}
                    onChange={(e) => setPostVisibility(e.target.value as 'public' | 'members')}
                  >
                    <option value="public">Visible to everyone</option>
                    <option value="members">Members only</option>
                  </select>
                  <button type="submit" className="button button-primary button-sm" disabled={isPosting}>
                    {isPosting ? 'Publishing…' : 'Publish post →'}
                  </button>
                </div>
              </form>
            )}

            <div className="chip-bar" role="group" aria-label="Filter posts by type" style={{ marginBottom: 18 }}>
              {TYPE_FILTERS.filter((f) => f.value !== 'bookmarked' || user).map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={`filter-chip ${typeFilter === filter.value ? 'active' : ''}`}
                  onClick={() => setTypeFilter(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {isLoading ? (
              <EmptyState title="Loading discussions…" description="Fetching community posts." />
            ) : visiblePosts.length === 0 ? (
              <EmptyState
                title={slug && !activeCommunity ? 'Topic not found' : 'No posts here yet'}
                description={
                  slug && !activeCommunity
                    ? 'That topic space does not exist or is inactive.'
                    : 'Start the first discussion, ask a question, or share a prototype for feedback.'
                }
                action={
                  user && (!slug || activeCommunity) ? (
                    <button
                      type="button"
                      className="button button-primary button-sm"
                      style={{ marginTop: 6 }}
                      onClick={() => setComposerOpen(true)}
                    >
                      + Start a post
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {visiblePosts.map((post) => {
                  const author = profilesById.get(post.author_id)
                  const topic = communitiesById.get(post.community_id)
                  const counts = reactionCounts.get(post.id) ?? EMPTY_REACTIONS
                  const mine = myReactions.get(post.id) ?? new Set<ReactionKind>()
                  const isSaved = bookmarkedIds.has(post.id)

                  return (
                    <article key={post.id} className="post-card">
                      <div className="post-card-meta">
                        <span className={getPostTypeClass(post.post_type)}>{getPostTypeLabel(post.post_type)}</span>
                        {post.is_pinned && <span className="tag tag-amber">Pinned</span>}
                        {post.accepted_comment_id && <span className="tag tag-green">✓ Solved</span>}
                        {topic && <Link to={`/community/${topic.slug}`} className="tag">{topic.name}</Link>}
                        <span>
                          by{' '}
                          {author ? (
                            <Link to={`/members/${author.slug}`} className="text-link" style={{ fontSize: 12.5 }}>
                              {author.display_name}
                            </Link>
                          ) : 'Community member'}
                          {' · '}{new Date(post.created_at).toLocaleDateString()}
                        </span>
                      </div>

                      <h3>
                        <Link to={`/community/posts/${post.id}`}>{post.title}</Link>
                      </h3>
                      <p className="post-body-preview">{post.body}</p>

                      <div className="post-actions-row">
                        <div className="chip-bar">
                          <button
                            type="button"
                            disabled={!user}
                            className={`filter-chip ${mine.has('like') ? 'active' : ''}`}
                            onClick={() => { void handleReaction(post.id, 'like') }}
                          >
                            ▲ {counts.like}
                          </button>
                          <button
                            type="button"
                            disabled={!user}
                            className={`filter-chip ${mine.has('helpful') ? 'active' : ''}`}
                            onClick={() => { void handleReaction(post.id, 'helpful') }}
                          >
                            💡 {counts.helpful}
                          </button>
                          {user && (
                            <button
                              type="button"
                              className={`filter-chip ${isSaved ? 'active' : ''}`}
                              onClick={() => { void handleBookmark(post.id) }}
                            >
                              {isSaved ? '✓ Saved' : 'Save'}
                            </button>
                          )}
                        </div>
                        <Link to={`/community/posts/${post.id}`} className="text-link" style={{ fontSize: 13 }}>
                          Open thread →
                        </Link>
                      </div>
                    </article>
                  )
                })}

                {hasMore && (
                  <button type="button" className="button button-secondary" onClick={() => { void loadMore() }}>
                    Load more posts
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

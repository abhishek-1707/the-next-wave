import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Skeleton from '../../components/ui/Skeleton'
import { fetchPublicProfiles, type PublicProfile } from '../../lib/communityApi'
import {
  blockUser,
  createComment,
  deleteComment,
  deletePost,
  EMPTY_REACTIONS,
  fetchComments,
  fetchCommunities,
  fetchMyBlockedUserIds,
  fetchMyPostBookmarks,
  fetchMyReactions,
  fetchPostById,
  fetchReactionCounts,
  getPostTypeClass,
  getPostTypeLabel,
  setAcceptedComment,
  submitReport,
  togglePostBookmark,
  toggleReaction,
  type Community,
  type CommunityPost,
  type PostComment,
  type ReactionCountMap,
  type ReactionKind,
  type ReportReason,
} from '../../lib/communityFeedApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function PostDetailPage({ user }: { user: User | null }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [post, setPost] = useState<CommunityPost | null>(null)
  const [communities, setCommunities] = useState<Community[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [comments, setComments] = useState<PostComment[]>([])
  const [reactionCounts, setReactionCounts] = useState<Map<string, ReactionCountMap>>(new Map())
  const [myReactions, setMyReactions] = useState<Map<string, Set<ReactionKind>>>(new Map())
  const [saved, setSaved] = useState(false)
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set())

  const [newComment, setNewComment] = useState('')
  const [replyToId, setReplyToId] = useState<string | null>(null)
  const [replyBody, setReplyBody] = useState('')
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: string } | null>(null)
  const [reportReason, setReportReason] = useState<ReportReason>('spam')
  const [reportDetails, setReportDetails] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState('')

  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured || !id) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([
      fetchPostById(id),
      fetchComments(id),
      fetchCommunities(),
      fetchPublicProfiles().catch(() => []),
      userId ? fetchMyPostBookmarks(userId) : Promise.resolve(new Set<string>()),
      userId ? fetchMyBlockedUserIds(userId) : Promise.resolve(new Set<string>()),
    ])
      .then(async ([foundPost, commentRows, commRows, profileRows, bookmarks, blocked]) => {
        if (!active) return
        setPost(foundPost)
        setComments(commentRows)
        setCommunities(commRows)
        setProfiles(profileRows)
        setSaved(bookmarks.has(id))
        setBlockedIds(blocked)

        if (foundPost) {
          const [pCounts, pMine] = await Promise.all([
            fetchReactionCounts('post', [foundPost.id]),
            userId ? fetchMyReactions(userId, 'post', [foundPost.id]) : Promise.resolve(new Map<string, Set<ReactionKind>>()),
          ])
          if (!active) return
          setReactionCounts(pCounts)
          setMyReactions(pMine)
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load this post.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [id, userId])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const community = useMemo(
    () => (post ? communities.find((c) => c.id === post.community_id) : undefined),
    [communities, post],
  )

  const visibleComments = useMemo(
    () => comments.filter((c) => !blockedIds.has(c.author_id)),
    [blockedIds, comments],
  )
  const visibleIdSet = useMemo(() => new Set(visibleComments.map((c) => c.id)), [visibleComments])
  const topComments = useMemo(
    () => visibleComments.filter((c) => c.parent_id === null || !visibleIdSet.has(c.parent_id)),
    [visibleComments, visibleIdSet],
  )
  const repliesByParent = useMemo(() => {
    const map = new Map<string, PostComment[]>()
    for (const c of visibleComments) {
      if (!c.parent_id || !visibleIdSet.has(c.parent_id)) continue
      const list = map.get(c.parent_id) ?? []
      list.push(c)
      map.set(c.parent_id, list)
    }
    return map
  }, [visibleComments, visibleIdSet])

  async function handleAddComment(event: FormEvent, parentId: string | null = null) {
    event.preventDefault()
    if (!user || !post || busyKey) return
    const body = parentId ? replyBody : newComment
    if (!body.trim()) return
    setBusyKey(parentId ? `reply-${parentId}` : 'comment')
    setError('')
    try {
      const created = await createComment({ postId: post.id, authorId: user.id, body, parentId })
      setComments((prev) => [...prev, created])
      if (parentId) {
        setReplyToId(null)
        setReplyBody('')
      } else {
        setNewComment('')
      }
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not post your comment.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDeletePost() {
    if (!post || busyKey) return
    setBusyKey('delete-post')
    try {
      await deletePost(post.id)
      navigate('/community')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete post.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (busyKey) return
    setBusyKey(`del-comment-${commentId}`)
    try {
      await deleteComment(commentId)
      setComments((prev) => prev.filter((c) => c.id !== commentId && c.parent_id !== commentId))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete comment.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleAcceptAnswer(commentId: string) {
    if (!post || busyKey) return
    const next = post.accepted_comment_id === commentId ? null : commentId
    setBusyKey(`accept-${commentId}`)
    try {
      await setAcceptedComment(post.id, next)
      setPost((prev) => (prev ? { ...prev, accepted_comment_id: next } : prev))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update accepted answer.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleReaction(kind: ReactionKind) {
    if (!user || !post || busyKey === `rx-${kind}`) return
    const isActive = myReactions.get(post.id)?.has(kind) ?? false
    setBusyKey(`rx-${kind}`)
    try {
      await toggleReaction({ userId: user.id, targetType: 'post', targetId: post.id, kind, active: isActive })
      setMyReactions((prev) => {
        const nextMine = new Map(prev)
        const set = new Set(nextMine.get(post.id) ?? [])
        if (isActive) set.delete(kind)
        else set.add(kind)
        nextMine.set(post.id, set)
        return nextMine
      })

      const counts = await fetchReactionCounts('post', [post.id])
      setReactionCounts((prev) => {
        const merged = new Map(prev)
        merged.set(post.id, counts.get(post.id) ?? { ...EMPTY_REACTIONS })
        return merged
      })
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update reaction.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleBookmark() {
    if (!user || !post || busyKey === 'bookmark') return
    setBusyKey('bookmark')
    try {
      await togglePostBookmark(user.id, post.id, saved)
      setSaved((prev) => !prev)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update bookmark.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleBlock(blockedId: string) {
    if (!user || user.id === blockedId || busyKey) return
    setBusyKey(`block-${blockedId}`)
    try {
      await blockUser(user.id, blockedId)
      setBlockedIds((prev) => new Set([...prev, blockedId]))
      setNotice('User blocked. Their posts and comments are now hidden from your view.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not block this user.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleReportSubmit(event: FormEvent) {
    event.preventDefault()
    if (!user || !reportTarget || busyKey) return
    setBusyKey('report')
    try {
      await submitReport({
        reporterId: user.id,
        targetType: reportTarget.type,
        targetId: reportTarget.id,
        reason: reportReason,
        details: reportDetails,
      })
      setReportTarget(null)
      setReportDetails('')
      setNotice('Report submitted. Thank you for helping keep The Next Wave safe.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not submit report.'))
    } finally {
      setBusyKey(null)
    }
  }

  if (!supabaseIsConfigured) {
    return (
      <section className="page-shell wrap">
        <Link to="/community" className="breadcrumb">← Back to community</Link>
        <EmptyState
          title="Supabase is not connected yet"
          description="Connect your Supabase project in .env.local to view community discussions."
        />
      </section>
    )
  }

  if (isLoading) {
    return (
      <section className="page-shell wrap" style={{ maxWidth: 900, display: 'grid', gap: 18 }}>
        <Skeleton variant="card" count={1} />
        <Skeleton variant="row" count={3} />
      </section>
    )
  }

  if (error && !post) {
    return (
      <section className="page-shell wrap">
        <Link to="/community" className="breadcrumb">← Back to community</Link>
        <EmptyState variant="error" title="Could not load post" description={error} />
      </section>
    )
  }

  if (!post) {
    return (
      <section className="page-shell wrap">
        <Link to="/community" className="breadcrumb">← Back to community</Link>
        <EmptyState title="Post not found" description="This post may be members-only, removed, or invalid." />
      </section>
    )
  }

  const author = profilesById.get(post.author_id)
  const counts = reactionCounts.get(post.id) ?? EMPTY_REACTIONS
  const mine = myReactions.get(post.id) ?? new Set<ReactionKind>()
  const isAuthor = user?.id === post.author_id

  return (
    <section className="page-shell wrap" style={{ maxWidth: 900 }}>
      <Link to={community ? `/community/${community.slug}` : '/community'} className="breadcrumb">
        ← Back to {community ? community.name : 'community'}
      </Link>

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <article data-glass="" className="post-card post-op-surface" style={{ marginBottom: 28 }}>
        <div className="post-card-meta">
          <span className={getPostTypeClass(post.post_type)}>{getPostTypeLabel(post.post_type)}</span>
          {post.is_pinned && <span className="tag tag-amber">Pinned</span>}
          {post.accepted_comment_id && <span className="tag tag-green">✓ Solved</span>}
          {community && <Link to={`/community/${community.slug}`} className="tag">{community.name}</Link>}
          <span>
            by{' '}
            {author ? (
              <Link to={`/members/${author.slug}`} className="text-link" style={{ fontSize: 12.5 }}>
                {author.display_name}
              </Link>
            ) : 'Community member'}
            {' · '}{new Date(post.created_at).toLocaleString()}
          </span>
        </div>

        <h1 style={{ fontSize: 'clamp(24px, 3.6vw, 34px)', margin: 0 }}>{post.title}</h1>
        <p className="post-body-full">{post.body}</p>

        <div className="post-actions-row">
          <div className="chip-bar">
            <button type="button" disabled={!user} className={`filter-chip ${mine.has('like') ? 'active' : ''}`} onClick={() => { void handleReaction('like') }}>
              ▲ {counts.like}
            </button>
            <button type="button" disabled={!user} className={`filter-chip ${mine.has('helpful') ? 'active' : ''}`} onClick={() => { void handleReaction('helpful') }}>
              💡 {counts.helpful}
            </button>
            <button type="button" disabled={!user} className={`filter-chip ${mine.has('celebrate') ? 'active' : ''}`} onClick={() => { void handleReaction('celebrate') }}>
              🎉 {counts.celebrate}
            </button>
            {user && (
              <button type="button" className={`filter-chip ${saved ? 'active' : ''}`} onClick={() => { void handleBookmark() }}>
                {saved ? '✓ Saved' : 'Save'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {user && !isAuthor && (
              <>
                <button type="button" className="remove-btn" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }} onClick={() => setReportTarget({ type: 'post', id: post.id })}>
                  Report
                </button>
                <button type="button" className="remove-btn" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }} onClick={() => { void handleBlock(post.author_id) }}>
                  Block
                </button>
              </>
            )}
            {isAuthor && (
              <button type="button" className="remove-btn" onClick={() => { void handleDeletePost() }}>
                Delete post
              </button>
            )}
          </div>
        </div>
      </article>

      <Modal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Report content"
        description="Help moderators keep The Next Wave safe and constructive."
        footer={(
          <>
            <button type="button" className="button button-ghost button-sm" onClick={() => setReportTarget(null)}>Cancel</button>
            <button type="submit" form="report-content-form" className="button button-primary button-sm" disabled={busyKey === 'report'}>
              {busyKey === 'report' ? 'Submitting…' : 'Submit report'}
            </button>
          </>
        )}
      >
        <form id="report-content-form" onSubmit={handleReportSubmit} style={{ display: 'grid', gap: 14 }}>
          <label className="field-label">
            Reason
            <select className="field-select" value={reportReason} onChange={(e) => setReportReason(e.target.value as ReportReason)}>
              <option value="spam">Spam</option>
              <option value="harassment">Harassment</option>
              <option value="plagiarism">Plagiarism / missing credit</option>
              <option value="unsafe_link">Unsafe link</option>
              <option value="off_topic">Off topic</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="field-label">
            Details (optional)
            <textarea className="field-textarea" rows={3} maxLength={800} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Brief context for moderators" />
          </label>
        </form>
      </Modal>

      {/* New comment */}
      <div className="detail-section">
        <h2>
          Replies <span className="detail-count">{visibleComments.length}</span>
        </h2>

        {user ? (
          <form data-glass="" className="post-composer" onSubmit={(e) => { void handleAddComment(e, null) }}>
            <label className="field-label">
              Add a comment
              <textarea
                className="field-textarea"
                rows={3}
                required
                maxLength={2000}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Share a helpful answer, idea, or constructive feedback…"
              />
            </label>
            <button type="submit" className="button button-primary button-sm" style={{ justifySelf: 'start' }}>
              Post reply →
            </button>
          </form>
        ) : (
          <p className="text-muted" style={{ fontSize: 13.5, marginBottom: 16 }}>
            <Link to="/signin" className="text-link">Sign in</Link> to join the conversation.
          </p>
        )}

        <div className="comment-thread">
          {topComments.length === 0 && (
            <EmptyState
              title="No replies yet"
              description={user ? 'Start the discussion with a helpful reply above.' : 'Sign in to share the first answer or perspective.'}
            />
          )}
          {topComments.map((comment) => {
            const cAuthor = profilesById.get(comment.author_id)
            const replies = repliesByParent.get(comment.id) ?? []
            const isAccepted = post.accepted_comment_id === comment.id

            return (
              <div key={comment.id} style={{ display: 'grid', gap: 10 }}>
                <article className={`comment-card ${isAccepted ? 'comment-card-accepted' : ''}`}>
                  <div className="post-card-meta">
                    {isAccepted && <span className="tag tag-green">✓ Accepted answer</span>}
                    <strong>
                      {cAuthor ? (
                        <Link to={`/members/${cAuthor.slug}`} className="text-link" style={{ fontSize: 13 }}>
                          {cAuthor.display_name}
                        </Link>
                      ) : 'Community member'}
                    </strong>
                    <span>· {new Date(comment.created_at).toLocaleString()}</span>
                  </div>
                  <p className="post-body-full" style={{ fontSize: 14 }}>{comment.body}</p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {user && (
                      <button
                        type="button"
                        className="auth-link-btn"
                        style={{ fontSize: 12.5 }}
                        onClick={() => {
                          setReplyBody('')
                          setReplyToId((curr) => (curr === comment.id ? null : comment.id))
                        }}
                      >
                        Reply
                      </button>
                    )}
                    {isAuthor && post.post_type === 'question' && (
                      <button type="button" className="auth-link-btn" style={{ fontSize: 12.5, color: 'var(--status-success)' }} onClick={() => { void handleAcceptAnswer(comment.id) }}>
                        {isAccepted ? 'Unmark answer' : 'Mark as answer'}
                      </button>
                    )}
                    {user && user.id !== comment.author_id && (
                      <button type="button" className="auth-link-btn" style={{ fontSize: 12.5, color: 'var(--text-muted)' }} onClick={() => setReportTarget({ type: 'comment', id: comment.id })}>
                        Report
                      </button>
                    )}
                    {user?.id === comment.author_id && (
                      <button type="button" className="auth-link-btn" style={{ fontSize: 12.5, color: 'var(--status-danger)' }} onClick={() => { void handleDeleteComment(comment.id) }}>
                        Delete
                      </button>
                    )}
                  </div>

                  {replyToId === comment.id && user && (
                    <form onSubmit={(e) => { void handleAddComment(e, comment.id) }} style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                      <textarea
                        className="field-textarea"
                        rows={2}
                        required
                        maxLength={2000}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder="Write a reply…"
                      />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="submit" className="button button-primary button-sm">Reply</button>
                        <button type="button" className="button button-ghost button-sm" onClick={() => setReplyToId(null)}>Cancel</button>
                      </div>
                    </form>
                  )}
                </article>

                {replies.length > 0 && (
                  <div className="comment-replies">
                    {replies.map((reply) => {
                      const rAuthor = profilesById.get(reply.author_id)
                      return (
                        <article key={reply.id} className="comment-card">
                          <div className="post-card-meta">
                            <strong>
                              {rAuthor ? (
                                <Link to={`/members/${rAuthor.slug}`} className="text-link" style={{ fontSize: 13 }}>
                                  {rAuthor.display_name}
                                </Link>
                              ) : 'Community member'}
                            </strong>
                            <span>· {new Date(reply.created_at).toLocaleString()}</span>
                          </div>
                          <p className="post-body-full" style={{ fontSize: 14 }}>{reply.body}</p>
                          <div style={{ display: 'flex', gap: 10 }}>
                            {user && user.id !== reply.author_id && (
                              <button
                                type="button"
                                className="auth-link-btn"
                                style={{ fontSize: 12.5, color: 'var(--text-muted)' }}
                                onClick={() => setReportTarget({ type: 'comment', id: reply.id })}
                              >
                                Report
                              </button>
                            )}
                            {user?.id === reply.author_id && (
                              <button type="button" className="auth-link-btn" style={{ fontSize: 12.5, color: 'var(--status-danger)' }} onClick={() => { void handleDeleteComment(reply.id) }}>
                                Delete
                              </button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

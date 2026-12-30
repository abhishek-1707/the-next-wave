import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import {
  fetchMyPostBookmarks,
  getPostTypeClass,
  getPostTypeLabel,
  togglePostBookmark,
  type CommunityPost,
} from '../../lib/communityFeedApi'
import {
  fetchMyOpportunityBookmarks,
  fetchOpenOpportunities,
  toggleOpportunityBookmark,
  type OpportunityRow,
} from '../../lib/ecosystemApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { formatCalendarDate, isSafeHttpUrl } from '../../lib/format'
import {
  fetchLearningResources,
  fetchMyEventRsvps,
  fetchMyLearningProgress,
  fetchPublishedEvents,
  setEventRsvp,
  setLearningProgress,
  type EventRsvpStatus,
  type LearningProgressStatus,
  type PublicEvent,
  type PublicLearningResource,
} from '../../lib/hubsApi'
import { supabase, supabaseIsConfigured } from '../../lib/supabase'

type SavedTab = 'posts' | 'opportunities' | 'learning' | 'events'

type SavedItemsPageProps = {
  user: User | null
}

export default function SavedItemsPage({ user }: SavedItemsPageProps) {
  const [activeTab, setActiveTab] = useState<SavedTab>('posts')
  const [savedPosts, setSavedPosts] = useState<CommunityPost[]>([])
  const [savedOpportunities, setSavedOpportunities] = useState<OpportunityRow[]>([])
  const [learningItems, setLearningItems] = useState<{ resource: PublicLearningResource; status: LearningProgressStatus }[]>([])
  const [rsvpEvents, setRsvpEvents] = useState<{ event: PublicEvent; status: EventRsvpStatus }[]>([])
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId || !supabaseIsConfigured) {
      setSavedPosts([])
      setSavedOpportunities([])
      setLearningItems([])
      setRsvpEvents([])
      setIsLoading(false)
      return
    }
    const uid = userId
    let active = true
    setIsLoading(true)
    setError('')

    async function load() {
      try {
        const [
          postIds,
          oppIds,
          allOpps,
          learningMap,
          allResources,
          rsvpMap,
          allEvents,
        ] = await Promise.all([
          fetchMyPostBookmarks(uid),
          fetchMyOpportunityBookmarks(uid),
          fetchOpenOpportunities(),
          fetchMyLearningProgress(uid),
          fetchLearningResources(),
          fetchMyEventRsvps(uid),
          fetchPublishedEvents(),
        ])

        let fetchedPosts: CommunityPost[] = []
        if (supabase && postIds.size > 0) {
          const { data, error: postError } = await supabase
            .from('posts')
            .select('id, community_id, author_id, post_type, title, body, accepted_comment_id, visibility, is_pinned, created_at')
            .in('id', Array.from(postIds))
            .order('created_at', { ascending: false })
          if (postError) throw postError
          fetchedPosts = (data ?? []) as CommunityPost[]
        }

        if (!active) return
        setSavedPosts(fetchedPosts)
        setSavedOpportunities(allOpps.filter((o) => oppIds.has(o.id)))
        setLearningItems(
          allResources
            .filter((r) => learningMap.has(r.id))
            .map((resource) => ({ resource, status: learningMap.get(resource.id)! })),
        )
        setRsvpEvents(
          allEvents
            .filter((ev) => rsvpMap.has(ev.id))
            .map((event) => ({ event, status: rsvpMap.get(event.id)! })),
        )
      } catch (caught) {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load your saved items right now.'))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void load()
    return () => { active = false }
  }, [userId])

  async function handleUnsavePost(postId: string) {
    if (!user || busyKey) return
    setBusyKey(`post:${postId}`)
    setError('')
    try {
      await togglePostBookmark(user.id, postId, true)
      setSavedPosts((curr) => curr.filter((p) => p.id !== postId))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not remove bookmark.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleUnsaveOpportunity(oppId: string) {
    if (!user || busyKey) return
    setBusyKey(`opp:${oppId}`)
    setError('')
    try {
      await toggleOpportunityBookmark(oppId, user.id, false)
      setSavedOpportunities((curr) => curr.filter((o) => o.id !== oppId))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not remove saved opportunity.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleLearningStatus(resourceId: string, status: LearningProgressStatus | null) {
    if (!user || busyKey) return
    setBusyKey(`learn:${resourceId}`)
    setError('')
    try {
      await setLearningProgress(resourceId, user.id, status)
      setLearningItems((curr) =>
        status === null
          ? curr.filter((item) => item.resource.id !== resourceId)
          : curr.map((item) => (item.resource.id === resourceId ? { ...item, status } : item)),
      )
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update learning progress.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleEventStatus(eventId: string, status: EventRsvpStatus | null) {
    if (!user || busyKey) return
    setBusyKey(`event:${eventId}`)
    setError('')
    try {
      await setEventRsvp(eventId, user.id, status)
      setRsvpEvents((curr) =>
        status === null
          ? curr.filter((item) => item.event.id !== eventId)
          : curr.map((item) => (item.event.id === eventId ? { ...item, status } : item)),
      )
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update event RSVP.'))
    } finally {
      setBusyKey(null)
    }
  }

  if (!user) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Sign in to view your saved items"
          description="Keep your bookmarked discussions, opportunities, learning resources, and event RSVPs together in one place."
          action={
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <Link to="/signin" className="button button-primary button-sm">Sign in →</Link>
              <Link to="/signup" className="button button-secondary button-sm">Create account</Link>
            </div>
          }
        />
      </section>
    )
  }

  const tabs: { id: SavedTab; label: string; count: number }[] = [
    { id: 'posts', label: 'Posts', count: savedPosts.length },
    { id: 'opportunities', label: 'Opportunities', count: savedOpportunities.length },
    { id: 'learning', label: 'Learning', count: learningItems.length },
    { id: 'events', label: 'Events', count: rsvpEvents.length },
  ]

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Personal workspace"
        title="Saved items & RSVPs"
        description="Everything you bookmarked, tracked, or RSVP’d to across The Next Wave."
        tone="cyan"
        stats={[
          { value: savedPosts.length, label: 'posts' },
          { value: savedOpportunities.length, label: 'opportunities' },
          { value: learningItems.length, label: 'learning' },
          { value: rsvpEvents.length, label: 'events' },
        ]}
        actions={
          <Link to="/app/home" className="button button-secondary button-sm">
            ← Member home
          </Link>
        }
      />

      <div style={{ marginBottom: 20 }}>
        <Tabs
          ariaLabel="Saved item categories"
          value={activeTab}
          onChange={setActiveTab}
          items={tabs.map((tab) => ({ value: tab.id, label: tab.label, count: tab.count }))}
        />
      </div>

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}

      {isLoading ? (
        activeTab === 'posts' ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <Skeleton variant="row" count={3} />
          </div>
        ) : (
          <div className="grid-2">
            <Skeleton variant="card" count={2} />
          </div>
        )
      ) : activeTab === 'posts' ? (
        savedPosts.length > 0 ? (
          <div style={{ display: 'grid', gap: 14 }}>
            {savedPosts.map((post) => (
              <article key={post.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={getPostTypeClass(post.post_type)}>{getPostTypeLabel(post.post_type)}</span>
                  <span className="text-secondary" style={{ fontSize: 12 }}>
                    {formatCalendarDate(post.created_at.slice(0, 10))}
                  </span>
                </div>
                <h2 style={{ fontSize: 19, margin: 0 }}>
                  <Link to={`/community/posts/${post.id}`} className="text-link">{post.title}</Link>
                </h2>
                <p className="text-secondary" style={{ margin: 0, fontSize: 14 }}>
                  {post.body.length > 180 ? `${post.body.slice(0, 180)}…` : post.body}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Link to={`/community/posts/${post.id}`} className="button button-secondary button-sm">
                    Open discussion →
                  </Link>
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyKey === `post:${post.id}`}
                    onClick={() => { void handleUnsavePost(post.id) }}
                  >
                    Remove bookmark
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No bookmarked posts yet"
            description="Bookmark discussions, Q&A answers, or showcases in the community to revisit them here."
            action={<Link to="/community" className="button button-primary button-sm" style={{ marginTop: 6 }}>Browse community →</Link>}
          />
        )
      ) : activeTab === 'opportunities' ? (
        savedOpportunities.length > 0 ? (
          <div className="grid-2">
            {savedOpportunities.map((opp) => (
              <article key={opp.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="tag tag-cyan">{opp.opportunity_type.replace('_', ' ')}</span>
                  <span className="text-secondary" style={{ fontSize: 12 }}>{opp.work_mode}</span>
                </div>
                <h2 style={{ fontSize: 18, margin: 0 }}>{opp.title}</h2>
                <p className="text-secondary" style={{ margin: 0, fontSize: 13 }}>
                  {opp.organization_name}
                  {opp.deadline ? ` · Deadline: ${formatCalendarDate(opp.deadline)}` : ''}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                  {isSafeHttpUrl(opp.source_url) && (
                    <a
                      href={opp.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="button button-primary button-sm"
                    >
                      Open source ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyKey === `opp:${opp.id}`}
                    onClick={() => { void handleUnsaveOpportunity(opp.id) }}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No saved opportunities yet"
            description="Save internships, fellowships, or open-source programs you want to apply to."
            action={<Link to="/opportunities" className="button button-primary button-sm" style={{ marginTop: 6 }}>Explore opportunities →</Link>}
          />
        )
      ) : activeTab === 'learning' ? (
        learningItems.length > 0 ? (
          <div className="grid-2">
            {learningItems.map(({ resource, status }) => (
              <article key={resource.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="tag tag-amber">{resource.topic}</span>
                  <span className="text-secondary" style={{ fontSize: 12 }}>{resource.level}</span>
                </div>
                <h2 style={{ fontSize: 18, margin: 0 }}>{resource.title}</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['saved', 'in_progress', 'done'] as const).map((nextStatus) => (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={busyKey === `learn:${resource.id}`}
                      className={`button button-sm ${status === nextStatus ? 'button-primary' : 'button-secondary'}`}
                      onClick={() => { void handleLearningStatus(resource.id, status === nextStatus ? null : nextStatus) }}
                    >
                      {nextStatus === 'saved' ? 'Saved' : nextStatus === 'in_progress' ? 'In progress' : 'Done'}
                    </button>
                  ))}
                  {isSafeHttpUrl(resource.url) && (
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="button button-ghost button-sm"
                    >
                      Open ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No tracked resources yet"
            description="Save guides or mark DSA sheets in progress from the Learning Hub."
            action={<Link to="/learn" className="button button-primary button-sm" style={{ marginTop: 6 }}>Open learning hub →</Link>}
          />
        )
      ) : rsvpEvents.length > 0 ? (
        <div className="grid-2">
          {rsvpEvents.map(({ event, status }) => (
            <article key={event.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag tag-green">{event.event_type}</span>
                <span className="text-secondary" style={{ fontSize: 12 }}>{event.format.replace('_', ' ')}</span>
              </div>
              <h2 style={{ fontSize: 18, margin: 0 }}>{event.title}</h2>
              <p className="text-secondary" style={{ margin: 0, fontSize: 13 }}>
                {event.organizer}
                {event.start_at ? ` · ${formatCalendarDate(event.start_at.slice(0, 10))}` : ''}
              </p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['interested', 'going'] as const).map((nextStatus) => (
                  <button
                    key={nextStatus}
                    type="button"
                    disabled={busyKey === `event:${event.id}`}
                    className={`button button-sm ${status === nextStatus ? 'button-primary' : 'button-secondary'}`}
                    onClick={() => { void handleEventStatus(event.id, status === nextStatus ? null : nextStatus) }}
                  >
                    {nextStatus === 'interested' ? 'Interested' : 'Going'}
                  </button>
                ))}
                <Link to="/events" className="button button-ghost button-sm">
                  View events →
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No event RSVPs yet"
          description="RSVP to hackathons, sprints, or workshops to keep them handy here."
          action={<Link to="/events" className="button button-primary button-sm" style={{ marginTop: 6 }}>Browse events →</Link>}
        />
      )}
    </section>
  )
}

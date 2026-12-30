import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import TimelineList from '../../components/ui/TimelineList'
import { useToast } from '../../components/ui/Toast'
import { isSafeHttpUrl } from '../../lib/format'
import { downloadEventIcs } from '../../lib/icsExport'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import {
  fetchEventRsvpCounts,
  fetchMyEventRsvps,
  fetchPublishedEvents,
  setEventRsvp,
  type EventRsvpCounts,
  type EventRsvpStatus,
  type PublicEvent,
} from '../../lib/hubsApi'
import { supabaseIsConfigured } from '../../lib/supabase'

function formatEventType(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function formatFormat(value: PublicEvent['format']): string {
  if (value === 'in_person') return 'In person'
  if (value === 'hybrid') return 'Online & In-person'
  return 'Online'
}

function getPosterLabel(event: PublicEvent, index: number): { eyebrow: string; display: string } {
  if (event.start_at) {
    const d = new Date(event.start_at)
    if (!Number.isNaN(d.getTime())) {
      return {
        eyebrow: d.toLocaleString('en-US', { month: 'short', year: 'numeric' }).toUpperCase(),
        display: String(d.getDate()).padStart(2, '0'),
      }
    }
  }
  const num = String(index + 1).padStart(2, '0')
  if (event.event_type === 'hackathon') return { eyebrow: `EVENT ${num} · ONGOING`, display: 'Open Season' }
  if (event.event_type === 'community_session') return { eyebrow: `EVENT ${num} · RECURRING`, display: 'Live Sessions' }
  return { eyebrow: `EVENT ${num} · OPEN`, display: event.organizer }
}

export default function EventsPage({ user }: { user: User | null }) {
  const { pushToast } = useToast()
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [counts, setCounts] = useState<Map<string, EventRsvpCounts>>(new Map())
  const [myRsvps, setMyRsvps] = useState<Map<string, EventRsvpStatus>>(new Map())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')
  const countsSeqRef = useRef(0)
  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    fetchPublishedEvents()
      .then(async (rows) => {
        if (!active) return
        setEvents(rows)
        const ids = rows.map((e) => e.id)
        const [countMap, rsvpMap] = await Promise.all([
          fetchEventRsvpCounts(ids),
          userId ? fetchMyEventRsvps(userId) : Promise.resolve(new Map<string, EventRsvpStatus>()),
        ])
        if (!active) return
        setCounts(countMap)
        setMyRsvps(rsvpMap)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load events right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [userId])

  async function toggleRsvp(eventId: string, nextStatus: EventRsvpStatus) {
    if (!user || busyId === eventId) return
    const current = myRsvps.get(eventId) ?? null
    const target = current === nextStatus ? null : nextStatus
    const seq = ++countsSeqRef.current
    setBusyId(eventId)
    setError('')

    try {
      await setEventRsvp(eventId, user.id, target)
      setMyRsvps((prev) => {
        const updated = new Map(prev)
        if (target === null) updated.delete(eventId)
        else updated.set(eventId, target)
        return updated
      })
      pushToast(target ? `RSVP updated: ${target}` : 'RSVP removed', 'success')

      const freshCounts = await fetchEventRsvpCounts(events.map((e) => e.id))
      if (seq === countsSeqRef.current) setCounts(freshCounts)
    } catch (caught) {
      const msg = getBackendErrorMessage(caught, 'Could not update your RSVP right now.')
      setError(msg)
      pushToast(msg, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const featured = events.find((e) => e.is_featured) ?? events[0] ?? null
  const remaining = featured ? events.filter((e) => e.id !== featured.id) : []

  return (
    <section className="page-shell wrap">
      <div className="editorial-flow">
        <PageHeader
          eyebrow="Events & hackathons"
          title="Build together on a deadline."
          description="Join workshops, project-building sessions, and open hackathons. Mark what you’re attending so teammates can find each other."
          variant="compact"
          stats={[
            { value: isLoading ? '—' : events.length, label: 'live events' },
            { value: '.ics', label: 'calendar export' },
          ]}
          actions={
            <Link to="/collaborate" className="button button-secondary">
              Co-host an event →
            </Link>
          }
        />

        {error && <p className="alert alert-error" role="alert">{error}</p>}

        {!supabaseIsConfigured ? (
          <EmptyState
            title="Connect Supabase to load live events"
            description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to view events and RSVP."
          />
        ) : isLoading ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <Skeleton variant="card" count={2} />
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            title="No upcoming events posted yet"
            description="Check back soon or contact our leads to co-host a workshop, hackathon, or project-building session."
            action={
              <Link to="/collaborate" className="button button-secondary button-sm" style={{ marginTop: 4 }}>
                Contact leads →
              </Link>
            }
          />
        ) : (
          <>
            {/* Dark-native Featured Event Spotlight (ZERO sunny cartoon banner!) */}
            {featured && (() => {
              const eventCounts = counts.get(featured.id) ?? { interested_count: 0, going_count: 0 }
              const myStatus = myRsvps.get(featured.id)
              const isBusy = busyId === featured.id
              const poster = getPosterLabel(featured, 0)
              const hasRealBanner = isSafeHttpUrl(featured.banner_url)

              return (
                <article className="nw-grid" style={{ alignItems: 'stretch', gap: 'clamp(24px, 4vw, 48px)' }}>
                  <div className="nw-col-5">
                    {hasRealBanner ? (
                      <div className="project-media-frame" style={{ height: '100%', minHeight: 240, borderRadius: 'var(--radius-xl)' }}>
                        <img src={featured.banner_url!} alt={featured.title} />
                      </div>
                    ) : (
                      <div
                        data-glass=""
                        data-glass-refract="soft"
                        className="event-poster-top"
                        style={{
                          height: '100%',
                          minHeight: 240,
                          borderRadius: 'var(--radius-xl)',
                          padding: '32px 28px',
                          border: '1px solid var(--glass-border-highlight)',
                          background:
                            'radial-gradient(360px 200px at 84% 16%, rgba(56,189,248,0.22), transparent 72%), var(--glass-surface)',
                          backdropFilter: 'blur(16px) saturate(145%)',
                          WebkitBackdropFilter: 'blur(16px) saturate(145%)',
                          boxShadow: 'var(--glass-shadow)',
                        }}
                      >
                        <div className="tag-list">
                          <Badge tone="accent">Featured</Badge>
                          <Badge>{formatFormat(featured.format)}</Badge>
                        </div>
                        <div className="event-poster-date" style={{ fontSize: 'clamp(2.2rem, 4vw, 3.4rem)' }}>
                          <span>{poster.eyebrow}</span>
                          {poster.display}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="nw-col-7" style={{ display: 'grid', gap: 14, alignContent: 'center' }}>
                    <div className="tag-list">
                      <Badge tone="accent">{formatEventType(featured.event_type)}</Badge>
                      <span className="mono text-muted" style={{ fontSize: 12 }}>By {featured.organizer}</span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: 'clamp(1.7rem, 3vw, 2.5rem)' }}>{featured.title}</h2>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15.5, maxWidth: '58ch', lineHeight: 1.7 }}>
                      {featured.description}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {user ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-pressed={myStatus === 'interested'}
                            className={`filter-chip ${myStatus === 'interested' ? 'active' : ''}`}
                            onClick={() => { void toggleRsvp(featured.id, 'interested') }}
                          >
                            ★ Interested ({eventCounts.interested_count})
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-pressed={myStatus === 'going'}
                            className={`filter-chip ${myStatus === 'going' ? 'active' : ''}`}
                            onClick={() => { void toggleRsvp(featured.id, 'going') }}
                          >
                            ✓ Going ({eventCounts.going_count})
                          </button>
                        </>
                      ) : (
                        <span className="mono text-muted" style={{ fontSize: 12 }}>
                          {eventCounts.interested_count} interested · {eventCounts.going_count} going
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                      {isSafeHttpUrl(featured.registration_url) ? (
                        <a href={featured.registration_url} target="_blank" rel="noreferrer" className="button button-primary">
                          {featured.cta_label} ↗
                        </a>
                      ) : !user ? (
                        <Link to="/signin" className="button button-primary">Sign in to RSVP →</Link>
                      ) : null}
                      {featured.start_at && (
                        <button
                          type="button"
                          className="button button-secondary"
                          onClick={() => {
                            downloadEventIcs({
                              id: featured.id,
                              title: featured.title,
                              description: featured.description,
                              location: featured.location || formatFormat(featured.format),
                              start_at: featured.start_at!,
                              registration_url: featured.registration_url,
                            })
                            pushToast('Calendar file (.ics) downloaded', 'info')
                          }}
                        >
                          + Calendar (.ics)
                        </button>
                      )}
                      {featured.discussion_post_id && (
                        <Link to={`/community/posts/${featured.discussion_post_id}`} className="text-link">
                          Team thread →
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              )
            })()}

            {/* Open Flowing Schedule Timeline */}
            {remaining.length > 0 && (
              <div style={{ maxWidth: 860 }}>
                <p className="eyebrow" style={{ marginBottom: 22 }}>More on the schedule</p>
                <TimelineList
                  items={remaining.map((event, idx) => {
                    const eventCounts = counts.get(event.id) ?? { interested_count: 0, going_count: 0 }
                    const myStatus = myRsvps.get(event.id)
                    const isBusy = busyId === event.id
                    const poster = getPosterLabel(event, idx + 1)

                    return {
                      id: event.id,
                      content: (
                        <div style={{ display: 'grid', gap: 10 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                            <Badge tone="accent">{formatEventType(event.event_type)}</Badge>
                            <Badge>{formatFormat(event.format)}</Badge>
                            <span className="mono text-muted" style={{ fontSize: 12 }}>
                              {poster.eyebrow} · {event.organizer}
                            </span>
                          </div>
                          <h3 style={{ margin: 0, fontSize: 22 }}>{event.title}</h3>
                          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14.5, maxWidth: '64ch' }}>
                            {event.description}
                          </p>
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                            {user ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  aria-pressed={myStatus === 'interested'}
                                  className={`filter-chip ${myStatus === 'interested' ? 'active' : ''}`}
                                  onClick={() => { void toggleRsvp(event.id, 'interested') }}
                                >
                                  ★ Interested ({eventCounts.interested_count})
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  aria-pressed={myStatus === 'going'}
                                  className={`filter-chip ${myStatus === 'going' ? 'active' : ''}`}
                                  onClick={() => { void toggleRsvp(event.id, 'going') }}
                                >
                                  ✓ Going ({eventCounts.going_count})
                                </button>
                              </>
                            ) : (
                              <span className="mono text-muted" style={{ fontSize: 12 }}>
                                {eventCounts.interested_count} interested · {eventCounts.going_count} going
                              </span>
                            )}
                            {isSafeHttpUrl(event.registration_url) && (
                              <a href={event.registration_url} target="_blank" rel="noreferrer" className="text-link">
                                {event.cta_label} ↗
                              </a>
                            )}
                            {event.start_at && (
                              <button
                                type="button"
                                className="button button-ghost button-sm"
                                onClick={() => {
                                  downloadEventIcs({
                                    id: event.id,
                                    title: event.title,
                                    description: event.description,
                                    location: event.location || formatFormat(event.format),
                                    start_at: event.start_at!,
                                    registration_url: event.registration_url,
                                  })
                                  pushToast('Calendar file (.ics) downloaded', 'info')
                                }}
                              >
                                + .ics
                              </button>
                            )}
                          </div>
                        </div>
                      ),
                    }
                  })}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

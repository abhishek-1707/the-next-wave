import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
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

export default function EventsPage({ user }: { user: User | null }) {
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

      const freshCounts = await fetchEventRsvpCounts(events.map((e) => e.id))
      if (seq === countsSeqRef.current) setCounts(freshCounts)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update your RSVP right now.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Events & hackathons"
        title="Build together on a deadline."
        description="Join workshops, project-building sessions, and open hackathons. Mark what you’re interested in or attending so the community can team up."
        tone="terracotta"
        bannerImage="/banner-events.jpg"
        bannerAlt="Students collaborating during a Next Wave demo night and hackathon"
        stats={[
          { value: isLoading ? '—' : events.length, label: 'published events' },
          { value: isLoading ? '—' : [...counts.values()].reduce((acc, c) => acc + c.going_count, 0), label: 'going' },
          { value: '.ics', label: 'calendar export' },
        ]}
        actions={
          <Link to="/collaborate" className="button button-secondary button-sm">
            Co-host an event →
          </Link>
        }
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>{error}</p>}

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load live events"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to view events and RSVP."
        />
      ) : isLoading ? (
        <div className="grid-3">
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events posted yet"
          description="Check back soon or contact our leads to co-host a workshop, hackathon, or project-building session."
          action={
            <Link to="/collaborate" className="button button-secondary button-sm" style={{ marginTop: 6 }}>
              Contact leads →
            </Link>
          }
        />
      ) : (
        <div className="grid-3">
          {events.map((event) => {
            const eventCounts = counts.get(event.id) ?? { interested_count: 0, going_count: 0 }
            const myStatus = myRsvps.get(event.id)
            const isBusy = busyId === event.id

            const eventDate = event.start_at ? new Date(event.start_at) : null
            const dateMonth = eventDate && !Number.isNaN(eventDate.getTime())
              ? eventDate.toLocaleString('en-US', { month: 'short' }).toUpperCase()
              : 'OPEN'
            const dateDay = eventDate && !Number.isNaN(eventDate.getTime())
              ? String(eventDate.getDate()).padStart(2, '0')
              : '•'
            const bannerSrc = isSafeHttpUrl(event.banner_url) ? event.banner_url : '/banner-events.jpg'

            return (
              <article key={event.id} className="event-card">
                <div className="event-visual-media">
                  <img src={bannerSrc} alt={event.title} loading="lazy" />
                  <div className="date-chip-float" aria-hidden="true">
                    <span>{dateMonth}</span>
                    <strong>{dateDay}</strong>
                  </div>
                </div>
                <div className="event-card-body">
                  <div className="tag-list">
                    <span className="tag tag-terracotta">{formatEventType(event.event_type)}</span>
                    <span className="tag">{formatFormat(event.format)}</span>
                    {event.is_featured && <span className="tag tag-amber">Featured</span>}
                  </div>
                  <h3>{event.title}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>{event.description}</p>

                <div className="text-muted" style={{ fontSize: 12.5 }}>
                  <span>By {event.organizer}</span>
                  {event.start_at && <span> · {new Date(event.start_at).toLocaleDateString()}</span>}
                  {event.registration_deadline && (
                    <span> · Deadline {new Date(event.registration_deadline).toLocaleDateString()}</span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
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
                    <span className="text-muted" style={{ fontSize: 12.5 }}>
                      {eventCounts.interested_count} interested · {eventCounts.going_count} going
                    </span>
                  )}
                </div>

                <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {isSafeHttpUrl(event.registration_url) ? (
                    <a href={event.registration_url} target="_blank" rel="noreferrer" className="button button-primary button-sm">
                      {event.cta_label} ↗
                    </a>
                  ) : !user ? (
                    <Link to="/signin" className="button button-secondary button-sm">
                      Sign in to RSVP →
                    </Link>
                  ) : null}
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
                      }}
                    >
                      + Calendar (.ics)
                    </button>
                  )}
                  {event.discussion_post_id && (
                    <Link to={`/community/posts/${event.discussion_post_id}`} className="text-link" style={{ fontSize: 12.5 }}>
                      Team thread →
                    </Link>
                  )}
                </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

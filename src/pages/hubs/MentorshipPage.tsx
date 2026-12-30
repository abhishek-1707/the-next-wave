import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import VerificationBadge from '../../components/ui/VerificationBadge'
import { fetchPublicProfiles, type PublicProfile } from '../../lib/communityApi'
import {
  fetchActiveMentors,
  fetchMyMentorProfile,
  fetchMyMentorshipRequests,
  saveMyMentorProfile,
  sendMentorshipRequest,
  updateMentorshipRequest,
  type MentorAvailability,
  type MentorFormat,
  type MentorProfileRow,
  type MentorshipRequestRow,
  type MentorshipStatus,
} from '../../lib/ecosystemApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

type MentorshipPageProps = {
  user: User | null
}

function statusClass(status: MentorshipStatus): string {
  if (status === 'accepted' || status === 'completed') return 'tag tag-green'
  if (status === 'declined' || status === 'withdrawn') return 'tag'
  return 'tag tag-amber'
}

export default function MentorshipPage({ user }: MentorshipPageProps) {
  const [mentors, setMentors] = useState<MentorProfileRow[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [myMentor, setMyMentor] = useState<MentorProfileRow | null>(null)
  const [requests, setRequests] = useState<MentorshipRequestRow[]>([])

  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | MentorAvailability>('all')
  const [topicFilter, setTopicFilter] = useState('')
  const [tab, setTab] = useState<'directory' | 'requests' | 'become'>('directory')

  // Request modal/inline form
  const [requestTargetId, setRequestTargetId] = useState<string | null>(null)
  const [reqTopic, setReqTopic] = useState('')
  const [reqGoal, setReqGoal] = useState('')
  const [mentorNotes, setMentorNotes] = useState<Record<string, string>>({})

  // Become-a-mentor form
  const [bio, setBio] = useState('')
  const [topicsInput, setTopicsInput] = useState('')
  const [availability, setAvailability] = useState<MentorAvailability>('open')
  const [preferredFormat, setPreferredFormat] = useState<MentorFormat>('async')
  const [isActive, setIsActive] = useState(true)

  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!user && tab !== 'directory') {
      setTab('directory')
      setRequestTargetId(null)
    }
  }, [user, tab])

  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([
      fetchActiveMentors(),
      fetchPublicProfiles().catch(() => []),
      userId ? fetchMyMentorProfile(userId) : Promise.resolve(null),
      userId ? fetchMyMentorshipRequests(userId) : Promise.resolve([]),
    ])
      .then(([mentorRows, profileRows, ownMentor, reqRows]) => {
        if (!active) return
        setMentors(mentorRows)
        setProfiles(profileRows)
        setMyMentor(ownMentor)
        setRequests(reqRows)
        if (ownMentor) {
          setBio(ownMentor.bio)
          setTopicsInput(ownMentor.expertise_topics.join(', '))
          setAvailability(ownMentor.availability)
          setPreferredFormat(ownMentor.preferred_format)
          setIsActive(ownMentor.is_active)
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load mentorship hub right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [userId])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])

  const filteredMentors = useMemo(() => {
    const query = topicFilter.trim().toLowerCase()
    return mentors.filter((m) => {
      if (availabilityFilter !== 'all' && m.availability !== availabilityFilter) return false
      if (!query) return true
      const prof = profilesById.get(m.user_id)
      const haystack = [
        prof?.display_name ?? '',
        prof?.headline ?? '',
        m.bio,
        ...m.expertise_topics,
      ].join(' ').toLowerCase()
      return haystack.includes(query)
    })
  }, [mentors, profilesById, availabilityFilter, topicFilter])

  const pendingIncomingCount = user
    ? requests.filter((r) => r.mentor_id === user.id && r.status === 'pending').length
    : 0

  async function handleSaveMentorProfile(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    const parsedTopics = topicsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12)

    setBusyId('save-mentor')
    setError('')
    setNotice('')
    try {
      const saved = await saveMyMentorProfile({
        userId: user.id,
        expertise_topics: parsedTopics,
        availability,
        preferred_format: preferredFormat,
        bio,
        is_active: isActive,
      })
      setMyMentor(saved)
      setMentors((prev) => {
        const without = prev.filter((row) => row.user_id !== saved.user_id)
        return saved.is_active ? [saved, ...without] : without
      })
      setNotice(saved.is_active ? 'Your mentor profile is live!' : 'Your mentor profile is hidden.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not save mentor profile.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleSendRequest(e: FormEvent, mentorId: string) {
    e.preventDefault()
    if (!user) return
    if (reqTopic.trim().length < 2 || reqGoal.trim().length < 10) {
      setError('Please enter a topic (2+ chars) and goal (10+ chars).')
      return
    }
    setBusyId(`req-${mentorId}`)
    setError('')
    setNotice('')
    try {
      const created = await sendMentorshipRequest({
        mentorId,
        menteeId: user.id,
        topic: reqTopic,
        goal: reqGoal,
      })
      setRequests((prev) => [created, ...prev])
      setRequestTargetId(null)
      setReqTopic('')
      setReqGoal('')
      setNotice('Mentorship request sent! Private contact info is never shared automatically.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not send mentorship request.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleRequestDecision(req: MentorshipRequestRow, status: MentorshipStatus) {
    setBusyId(req.id)
    setError('')
    setNotice('')
    try {
      await updateMentorshipRequest(req.id, status, mentorNotes[req.id])
      setRequests((prev) =>
        prev.map((row) =>
          row.id === req.id
            ? { ...row, status, mentor_note: mentorNotes[req.id]?.trim() || row.mentor_note }
            : row,
        ),
      )
      setNotice(`Mentorship request marked as ${status}.`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update request status.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Mentorship"
        title="Learn from experienced builders."
        description="Platform-mediated mentorship requests keep contact details private. Share your goal, get matched on a topic, and follow our community guidelines."
        variant="compact"
        stats={mentors.length > 0 ? [
          { value: mentors.length, label: 'active mentors' },
          { value: mentors.filter((m) => m.availability === 'open').length, label: 'open now' },
        ] : undefined}
        actions={
          <>
            {user ? (
              <button
                type="button"
                className="button button-primary button-sm"
                onClick={() => setTab('become')}
              >
                {myMentor ? 'Edit mentor profile' : 'Become a mentor'} →
              </button>
            ) : (
              <Link to="/signin" className="button button-primary button-sm">Sign in to connect →</Link>
            )}
            <Link to="/guidelines" className="button button-ghost button-sm">Guidelines</Link>
          </>
        }
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <div style={{ marginBottom: 20 }}>
        <Tabs
          ariaLabel="Mentorship sections"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'directory', label: 'Mentors', count: mentors.length },
            ...(user
              ? [
                  {
                    value: 'requests' as const,
                    label: pendingIncomingCount > 0 ? `My Requests · ${pendingIncomingCount} pending` : 'My Requests',
                    count: requests.length,
                  },
                  { value: 'become' as const, label: myMentor ? 'Mentor Settings' : 'Become a Mentor' },
                ]
              : []),
          ]}
        />
      </div>

      {tab === 'directory' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(['all', 'open', 'limited'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`filter-chip ${availabilityFilter === mode ? 'active' : ''}`}
                  onClick={() => setAvailabilityFilter(mode)}
                >
                  {mode === 'all' ? 'All availability' : mode === 'open' ? 'Open' : 'Limited'}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="search-input search-input-glass"
              aria-label="Filter mentors by topic or name"
              placeholder="Filter by topic or name…"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              style={{ flex: '1 1 200px', width: '100%', maxWidth: 320, minWidth: 0 }}
            />
          </div>

          {!supabaseIsConfigured ? (
            <EmptyState
              title="Connect Supabase to browse mentors"
              description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local."
            />
          ) : isLoading ? (
            <div className="grid-3">
              <Skeleton variant="card" count={3} />
            </div>
          ) : filteredMentors.length === 0 ? (
            <EmptyState
              title={mentors.length === 0 ? 'No active mentors yet' : 'No mentors match your filters'}
              description={
                mentors.length === 0
                  ? 'We never populate fake profiles. If you enjoy helping beginners and builders, opt in to be the first mentor!'
                  : 'Try another topic keyword or switch availability back to All.'
              }
              action={
                mentors.length === 0 ? (
                  user ? (
                    <button type="button" className="button button-primary button-sm" style={{ marginTop: 8 }} onClick={() => setTab('become')}>
                      Become a mentor →
                    </button>
                  ) : (
                    <Link to="/signup" className="button button-primary button-sm" style={{ marginTop: 8 }}>Join The Next Wave →</Link>
                  )
                ) : (
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => { setAvailabilityFilter('all'); setTopicFilter('') }}
                  >
                    Reset filters
                  </button>
                )
              }
            />
          ) : (
            <div className="grid-3">
              {filteredMentors.map((mentor) => {
                const profile = profilesById.get(mentor.user_id)
                const isSelf = user?.id === mentor.user_id
                const canRequest = user && !isSelf && mentor.availability !== 'paused'

                return (
                  <article key={mentor.user_id} data-glass="" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
                    <div className="tag-list">
                      <span className={mentor.availability === 'open' ? 'tag tag-green' : mentor.availability === 'limited' ? 'tag tag-amber' : 'tag'}>
                        {mentor.availability}
                      </span>
                      <span className="tag">{mentor.preferred_format}</span>
                    </div>

                    <div>
                      <h3 style={{ margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {profile ? (
                          <Link to={`/members/${profile.slug}`}>{profile.display_name}</Link>
                        ) : (
                          'Community Mentor'
                        )}
                        {profile && <VerificationBadge level={profile.verification_level} />}
                      </h3>
                      {profile?.headline && (
                        <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>{profile.headline}</p>
                      )}
                    </div>

                    {mentor.bio && <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{mentor.bio}</p>}

                    {mentor.expertise_topics.length > 0 && (
                      <div className="tag-list">
                        {mentor.expertise_topics.map((topic) => (
                          <span key={topic} className="tag tag-cyan">{topic}</span>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                      {canRequest ? (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          onClick={() => {
                            setRequestTargetId(mentor.user_id)
                            setReqTopic(mentor.expertise_topics[0] ?? '')
                            setReqGoal('')
                          }}
                        >
                          Request mentorship →
                        </button>
                      ) : !user ? (
                        <Link to="/signin" className="button button-ghost button-sm">Sign in to request</Link>
                      ) : isSelf ? (
                        <span className="text-muted" style={{ fontSize: 12.5 }}>This is your mentor listing</span>
                      ) : (
                        <span className="text-muted" style={{ fontSize: 12.5 }}>Currently paused</span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <Modal
            isOpen={Boolean(requestTargetId && user)}
            onClose={() => { setRequestTargetId(null); setReqTopic(''); setReqGoal('') }}
            title={`Request mentorship${requestTargetId ? ` from ${profilesById.get(requestTargetId)?.display_name ?? 'mentor'}` : ''}`}
            description="Private emails and phone numbers are never shared automatically."
            footer={(
              <>
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => { setRequestTargetId(null); setReqTopic(''); setReqGoal('') }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="mentor-request-form"
                  className="button button-primary button-sm"
                  disabled={!requestTargetId || busyId === `req-${requestTargetId}`}
                >
                  {requestTargetId && busyId === `req-${requestTargetId}` ? 'Sending…' : 'Send request'}
                </button>
              </>
            )}
          >
            <form
              id="mentor-request-form"
              className="auth-form"
              onSubmit={(e) => {
                if (requestTargetId) void handleSendRequest(e, requestTargetId)
              }}
            >
              <label className="field-label">
                <span>Topic</span>
                <input
                  required
                  maxLength={80}
                  placeholder="e.g., React state, DSA plan"
                  value={reqTopic}
                  onChange={(e) => setReqTopic(e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Your goal</span>
                <textarea
                  required
                  rows={4}
                  maxLength={800}
                  placeholder="What are you working on and how can they help?"
                  value={reqGoal}
                  onChange={(e) => setReqGoal(e.target.value)}
                />
              </label>
            </form>
          </Modal>
        </div>
      )}

      {tab === 'requests' && user && (
        <div style={{ display: 'grid', gap: 12 }}>
          {requests.length === 0 ? (
            <EmptyState
              title="No mentorship requests yet"
              description="Requests you send or receive will appear here."
            />
          ) : (
            requests.map((req) => {
              const isMentor = req.mentor_id === user.id
              const otherId = isMentor ? req.mentee_id : req.mentor_id
              const other = profilesById.get(otherId)

              return (
                <article key={req.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={statusClass(req.status)}>{req.status}</span>
                      <span className="tag tag-cyan">{isMentor ? 'Incoming' : 'Sent'}</span>
                      <strong>{req.topic}</strong>
                    </div>
                    <span className="text-muted" style={{ fontSize: 12 }}>
                      {new Date(req.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-muted" style={{ margin: 0, fontSize: 12.5 }}>
                    {isMentor ? 'From' : 'To'}:{' '}
                    {other ? <Link to={`/members/${other.slug}`} className="text-link">{other.display_name}</Link> : 'Community member'}
                  </p>
                  <p className="text-secondary" style={{ margin: 0, fontSize: 13.5 }}>{req.goal}</p>

                  {req.mentor_note && (
                    <p className="alert alert-info" style={{ margin: 0 }}>
                      <strong>Mentor note:</strong> {req.mentor_note}
                    </p>
                  )}

                  {isMentor && req.status === 'pending' && (
                    <div style={{ display: 'grid', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                      <input
                        placeholder="Optional response note (e.g. next steps or preferred async channel)"
                        maxLength={500}
                        value={mentorNotes[req.id] ?? ''}
                        onChange={(e) => setMentorNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                      />
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="button button-primary button-sm"
                          disabled={busyId === req.id}
                          onClick={() => { void handleRequestDecision(req, 'accepted') }}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="button button-ghost button-sm"
                          disabled={busyId === req.id}
                          onClick={() => { void handleRequestDecision(req, 'declined') }}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!isMentor && req.status === 'pending' && (
                      <button
                        type="button"
                        className="button button-ghost button-sm"
                        disabled={busyId === req.id}
                        onClick={() => { void handleRequestDecision(req, 'withdrawn') }}
                      >
                        Withdraw
                      </button>
                    )}
                    {req.status === 'accepted' && (
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={busyId === req.id}
                        onClick={() => { void handleRequestDecision(req, 'completed') }}
                      >
                        Mark completed
                      </button>
                    )}
                  </div>
                </article>
              )
            })
          )}
        </div>
      )}

      {tab === 'become' && user && (
        <div data-glass="" className="card" style={{ maxWidth: 640 }}>
          <h2 style={{ fontSize: 20, marginBottom: 6 }}>{myMentor ? 'Update your mentor profile' : 'Opt in as a community mentor'}</h2>
          <p className="text-muted" style={{ fontSize: 13.5, marginBottom: 18 }}>
            Your email and phone stay private. Publish a short bio and expertise areas so learners can send
            structured requests.
          </p>
          <form className="auth-form" onSubmit={(e) => { void handleSaveMentorProfile(e) }}>
            <label className="field-label">
              <span className="field-label-row">
                <span>Expertise topics</span>
                <span className="field-hint">Comma-separated (max 12)</span>
              </span>
              <input
                value={topicsInput}
                onChange={(e) => setTopicsInput(e.target.value)}
                placeholder="React, System Design, DSA, Career Prep"
              />
            </label>

            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field-label">
                <span>Availability</span>
                <select value={availability} onChange={(e) => setAvailability(e.target.value as MentorAvailability)}>
                  <option value="open">Open</option>
                  <option value="limited">Limited</option>
                  <option value="paused">Paused</option>
                </select>
              </label>

              <label className="field-label">
                <span>Preferred format</span>
                <select value={preferredFormat} onChange={(e) => setPreferredFormat(e.target.value as MentorFormat)}>
                  <option value="async">Async feedback</option>
                  <option value="call">Short calls</option>
                  <option value="both">Both async &amp; calls</option>
                </select>
              </label>
            </div>

            <label className="field-label">
              <span className="field-label-row">
                <span>Short mentor bio</span>
                <span className="field-hint">{bio.length}/800</span>
              </span>
              <textarea
                rows={4}
                maxLength={800}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what you've built and who you love mentoring."
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Show my profile in the Mentorship directory</span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="button button-primary button-sm" disabled={busyId === 'save-mentor'}>
                {busyId === 'save-mentor' ? 'Saving…' : 'Save mentor profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

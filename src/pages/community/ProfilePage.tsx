import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import ProjectCard from '../../components/cards/ProjectCard'
import Skeleton from '../../components/ui/Skeleton'
import VerificationBadge from '../../components/ui/VerificationBadge'
import { Reveal } from '../../components/motion/MotionPrimitives'
import {
  fetchProfileBySlug,
  fetchProjectsByUserId,
  fetchPublicAchievements,
  isSafeHttpUrl,
  type PublicAchievement,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import {
  fetchConnectionBetween,
  fetchMemberContributions,
  removeConnection,
  respondToConnection,
  sendConnectionRequest,
  type ContributionSummary,
  type MemberConnection,
} from '../../lib/collaborationApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { formatCalendarDate } from '../../lib/format'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function ProfilePage({ user }: { user: User | null }) {
  const { slug = '' } = useParams()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [achievements, setAchievements] = useState<PublicAchievement[]>([])
  const [contributions, setContributions] = useState<ContributionSummary>({
    postCount: 0,
    solvedAnswers: 0,
    collaboratedProjects: [],
  })
  const [connection, setConnection] = useState<MemberConnection | null>(null)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured || !slug) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    async function load() {
      try {
        const found = await fetchProfileBySlug(slug)
        if (!active) return
        setProfile(found)
        if (found) {
          const [projRows, achRows, contrib, conn] = await Promise.all([
            fetchProjectsByUserId(found.id),
            fetchPublicAchievements(found.id),
            fetchMemberContributions(found.id).catch(() => ({ postCount: 0, solvedAnswers: 0, collaboratedProjects: [] })),
            userId && userId !== found.id
              ? fetchConnectionBetween(userId, found.id).catch(() => null)
              : Promise.resolve(null),
          ])
          if (!active) return
          setProjects(projRows)
          setAchievements(achRows)
          setContributions(contrib)
          setConnection(conn)
        }
      } catch (caught) {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load this profile.'))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void load()
    return () => { active = false }
  }, [slug, userId])

  async function handleConnect() {
    if (!user || !profile || isBusy) return
    setIsBusy(true)
    setActionError('')
    try {
      const created = await sendConnectionRequest(user.id, profile.id)
      setConnection(created)
    } catch (caught) {
      setActionError(getBackendErrorMessage(caught, 'Could not send connection request.'))
    } finally {
      setIsBusy(false)
    }
  }

  async function handleRespond(status: 'accepted' | 'declined') {
    if (!connection || isBusy) return
    setIsBusy(true)
    setActionError('')
    try {
      await respondToConnection(connection.id, status)
      setConnection({ ...connection, status })
    } catch (caught) {
      setActionError(getBackendErrorMessage(caught, 'Could not respond to connection request.'))
    } finally {
      setIsBusy(false)
    }
  }

  async function handleRemoveConnection() {
    if (!connection || isBusy) return
    setIsBusy(true)
    setActionError('')
    try {
      await removeConnection(connection.id)
      setConnection(null)
    } catch (caught) {
      setActionError(getBackendErrorMessage(caught, 'Could not remove connection.'))
    } finally {
      setIsBusy(false)
    }
  }

  if (!supabaseIsConfigured) {
    return (
      <section className="page-shell wrap">
        <Link to="/members" className="breadcrumb">← Back to members</Link>
        <EmptyState
          title="Supabase is not connected yet"
          description="Add your Supabase URL and publishable key in .env.local to view public member profiles."
        />
      </section>
    )
  }

  if (isLoading) {
    return (
      <section className="page-shell wrap" style={{ display: 'grid', gap: 20 }}>
        <Skeleton variant="hero" count={1} />
        <div className="grid-3"><Skeleton variant="row" count={3} /></div>
      </section>
    )
  }

  if (error) {
    return (
      <section className="page-shell wrap">
        <Link to="/members" className="breadcrumb">← Back to members</Link>
        <EmptyState title="Could not load profile" description={error} variant="error" />
      </section>
    )
  }

  if (!profile) {
    return (
      <section className="page-shell wrap">
        <Link to="/members" className="breadcrumb">← Back to members</Link>
        <EmptyState
          title="Profile not found"
          description="This member profile may be private, members-only, or not published yet."
          action={
            <Link to="/members" className="button button-secondary button-sm" style={{ marginTop: 6 }}>
              Browse directory
            </Link>
          }
        />
      </section>
    )
  }

  const initial = profile.display_name.trim().charAt(0).toUpperCase() || 'M'
  const links = profile.external_links ?? {}
  const isSelf = user?.id === profile.id
  let toneHash = 0
  const seed = profile.slug || profile.display_name
  for (let i = 0; i < seed.length; i += 1) toneHash = (toneHash * 31 + seed.charCodeAt(i)) % 5
  const avatarTone = `avatar-tone-${Math.abs(toneHash) % 5}`

  return (
    <section className="page-shell wrap">
      <Link to="/members" className="breadcrumb">← Back to members</Link>

      {actionError && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{actionError}</p>}

      <header className="profile-hero">
        <div className={`avatar-circle avatar-circle-lg ${avatarTone}`}>
          {isSafeHttpUrl(profile.avatar_url) ? (
            <img src={profile.avatar_url} alt={profile.display_name} />
          ) : (
            initial
          )}
        </div>

        <div>
          <div className="profile-meta-row">
            <span className="tag tag-cyan" style={{ textTransform: 'capitalize' }}>
              {(profile.member_role || 'member').replace(/_/g, ' ')}
            </span>
            <VerificationBadge level={profile.verification_level} showRegistered />
          </div>
          <h1>{profile.display_name}</h1>
          {profile.headline && (
            <p className="member-card-headline" style={{ fontSize: 15, marginBottom: 12 }}>
              {profile.headline}
            </p>
          )}
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}

          {profile.skills.length > 0 && (
            <div className="tag-list" style={{ marginBottom: 14 }} aria-label="Skills">
              {profile.skills.map((skill) => (
                <span key={skill} className="tag">{skill}</span>
              ))}
            </div>
          )}

          {profile.interests && profile.interests.length > 0 && (
            <div className="tag-list" aria-label="Interests">
              {profile.interests.map((interest) => (
                <span key={interest} className="tag tag-amber">{interest}</span>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {user && !isSelf && (
            connection === null ? (
              <button type="button" className="button button-primary button-sm" onClick={() => { void handleConnect() }}>
                + Connect
              </button>
            ) : connection.status === 'accepted' ? (
              <button type="button" className="button button-ghost button-sm" onClick={() => { void handleRemoveConnection() }}>
                ✓ Connected
              </button>
            ) : connection.status === 'pending' && connection.requester_id === user.id ? (
              <button type="button" className="button button-ghost button-sm" onClick={() => { void handleRemoveConnection() }}>
                Pending (cancel)
              </button>
            ) : connection.status === 'pending' && connection.addressee_id === user.id ? (
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="button button-primary button-sm" onClick={() => { void handleRespond('accepted') }}>
                  Accept
                </button>
                <button type="button" className="button button-ghost button-sm" onClick={() => { void handleRespond('declined') }}>
                  Decline
                </button>
              </div>
            ) : null
          )}

          {isSelf && (
            <Link to="/profile/edit" className="button button-primary button-sm">
              Edit profile
            </Link>
          )}

          {isSafeHttpUrl(links.github) && (
            <a href={links.github} target="_blank" rel="noreferrer" className="button button-secondary button-sm">
              GitHub ↗
            </a>
          )}
          {isSafeHttpUrl(links.linkedin) && (
            <a href={links.linkedin} target="_blank" rel="noreferrer" className="button button-secondary button-sm">
              LinkedIn ↗
            </a>
          )}
          {isSafeHttpUrl(links.website) && (
            <a href={links.website} target="_blank" rel="noreferrer" className="button button-ghost button-sm">
              Website ↗
            </a>
          )}
        </div>
      </header>

      {/* Contribution summary */}
      <Reveal>
        <div className="detail-section">
          <h2>Community contributions</h2>
          <div className="grid-3">
            <div data-glass="" className="pulse-metric">
              <strong>{projects.length + contributions.collaboratedProjects.length}</strong>
              <small>Projects led &amp; joined</small>
            </div>
            <div data-glass="" className="pulse-metric">
              <strong>{contributions.postCount}</strong>
              <small>Discussions &amp; posts</small>
            </div>
            <div data-glass="" className="pulse-metric">
              <strong>{contributions.solvedAnswers}</strong>
              <small>Accepted Q&amp;A answers</small>
            </div>
          </div>
        </div>
      </Reveal>

      <div className="detail-section">
        <h2>
          Projects &amp; contributions <span className="detail-count">{projects.length}</span>
        </h2>
        {projects.length > 0 ? (
          <div className="grid-2">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} showFullTeam />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No published projects yet"
            description="Projects added by this member will appear here once published."
          />
        )}
      </div>

      {contributions.collaboratedProjects.length > 0 && (
        <div className="detail-section">
          <h2>
            Team collaborations <span className="detail-count">{contributions.collaboratedProjects.length}</span>
          </h2>
          <div className="grid-2">
            {contributions.collaboratedProjects.map((item) => (
              <Link key={item.project_id} to={`/projects/${item.project_id}`} className="card card-hover">
                <span className="tag tag-cyan" style={{ marginBottom: 8 }}>{item.role}</span>
                <h3>{item.title}</h3>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="detail-section">
        <h2>
          Achievements &amp; milestones <span className="detail-count">{achievements.length}</span>
        </h2>
        {achievements.length > 0 ? (
          <div className="grid-2">
            {achievements.map((achievement) => (
              <article key={achievement.id} className="achievement-card">
                <h3>{achievement.title}</h3>
                {achievement.details && <p>{achievement.details}</p>}
                <div className="achievement-meta">
                  <span>{achievement.occurred_on ? formatCalendarDate(achievement.occurred_on) : 'Milestone'}</span>
                  {isSafeHttpUrl(achievement.evidence_url) && (
                    <a href={achievement.evidence_url} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12 }}>
                      View proof ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No achievements listed yet"
            description="Awards, certificates, and project milestones will appear here."
          />
        )}
      </div>
    </section>
  )
}

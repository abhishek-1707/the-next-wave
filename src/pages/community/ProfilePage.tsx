import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import ProjectCard from '../../components/cards/ProjectCard'
import VerificationBadge from '../../components/ui/VerificationBadge'
import {
  fetchProfileBySlug,
  fetchProjectsByUserId,
  fetchPublicAchievements,
  isSafeHttpUrl,
  type PublicAchievement,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function ProfilePage() {
  const { slug = '' } = useParams()
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [achievements, setAchievements] = useState<PublicAchievement[]>([])
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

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
          const [projRows, achRows] = await Promise.all([
            fetchProjectsByUserId(found.id),
            fetchPublicAchievements(found.id),
          ])
          if (!active) return
          setProjects(projRows)
          setAchievements(achRows)
        }
      } catch (caught) {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load this profile.'))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void load()
    return () => { active = false }
  }, [slug])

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
      <section className="page-shell wrap">
        <EmptyState title="Loading profile…" description="Fetching member details, projects, and milestones." />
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

  return (
    <section className="page-shell wrap">
      <Link to="/members" className="breadcrumb">← Back to members</Link>

      <header className="profile-hero">
        <div className="avatar-circle avatar-circle-lg" aria-hidden="true">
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
                  <span>{achievement.occurred_on ? new Date(achievement.occurred_on).toLocaleDateString() : 'Milestone'}</span>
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

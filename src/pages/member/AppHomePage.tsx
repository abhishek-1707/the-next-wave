import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import MemberCard from '../../components/cards/MemberCard'
import ProjectCard from '../../components/cards/ProjectCard'
import ProgressWidget from '../../components/ui/ProgressWidget'
import OnboardingChecklist from '../../components/ui/OnboardingChecklist'
import PageHeader from '../../components/ui/PageHeader'
import DailyWarmupCard from '../../components/home/DailyWarmupCard'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { supabaseIsConfigured } from '../../lib/supabase'

type AppHomePageProps = {
  user: User | null
}

export default function AppHomePage({ user }: AppHomePageProps) {
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true

    Promise.all([fetchPublicProfiles(), fetchPublicProjects()])
      .then(([profileRows, projectRows]) => {
        if (!active) return
        setProfiles(profileRows)
        setProjects(projectRows)
      })
      .catch(() => {
        if (active) setLoadError('Could not load recent community activity right now. Please refresh shortly.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const myProfile = user ? profiles.find((p) => p.id === user.id) : undefined
  const hasOwnProject = Boolean(user && projects.some((p) => p.user_id === user.id))
  const recruitingProjects = projects.filter((p) => p.project_status === 'recruiting').slice(0, 2)
  const latestProjects = projects.slice(0, 4)
  const peers = profiles.filter((p) => p.id !== user?.id).slice(0, 3)

  if (!user) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Sign in to open your member home"
          description="See active community projects, connect with peers, edit your profile, and track your building progress."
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

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Member home"
        title={`Welcome back${myProfile ? `, ${myProfile.display_name}` : ''}.`}
        description="See what teams are building, discover collaborators, and keep your proof of work up to date."
        tone="cyan"
        stats={[
          { value: isLoading ? '—' : profiles.length, label: 'members' },
          { value: isLoading ? '—' : projects.length, label: 'projects' },
          { value: isLoading ? '—' : projects.filter((p) => p.project_status === 'recruiting').length, label: 'recruiting' },
        ]}
        actions={
          <>
            <Link to="/profile/edit" className="button button-primary button-sm">
              {myProfile ? 'Edit profile & projects' : 'Complete your profile'} →
            </Link>
            {myProfile && (
              <Link to={`/members/${myProfile.slug}`} className="button button-secondary button-sm">
                View public profile
              </Link>
            )}
          </>
        }
      />

      <div className="app-home-grid">
        {/* Left: Live community pulse */}
        <div style={{ display: 'grid', gap: 28 }}>
          {loadError && <p className="alert alert-error" role="alert">{loadError}</p>}
          {!isLoading && (
            <OnboardingChecklist user={user} profile={myProfile} hasProject={hasOwnProject} />
          )}
          {recruitingProjects.length > 0 && (
            <div>
              <div className="section-header" style={{ marginBottom: 16 }}>
                <h2 style={{ fontSize: 22 }}>Projects looking for collaborators</h2>
                <Link to="/projects" className="text-link" style={{ fontSize: 13 }}>All projects →</Link>
              </div>
              <div className="grid-2">
                {recruitingProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} author={profilesById.get(project.user_id)} />
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="section-header" style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 22 }}>Recent community builds</h2>
              <Link to="/projects" className="text-link" style={{ fontSize: 13 }}>Explore all →</Link>
            </div>
            {isLoading ? (
              <EmptyState title="Loading community activity…" description="Fetching latest projects and members." />
            ) : latestProjects.length > 0 ? (
              <div className="grid-2">
                {latestProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} author={profilesById.get(project.user_id)} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No community projects yet"
                description="Share the first project and credit your teammates."
                action={<Link to="/profile/edit#projects" className="button button-primary button-sm" style={{ marginTop: 6 }}>Share a project →</Link>}
              />
            )}
          </div>

          {peers.length > 0 && (
            <div>
              <div className="section-header" style={{ marginBottom: 16 }}>
                <h2 style={{ fontSize: 22 }}>Members to connect with</h2>
                <Link to="/members" className="text-link" style={{ fontSize: 13 }}>View directory →</Link>
              </div>
              <div className="grid-3">
                {peers.map((peer) => (
                  <MemberCard key={peer.id} profile={peer} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick actions + personal progress widget */}
        <aside style={{ display: 'grid', gap: 18 }}>
          <div className="card">
            <p className="eyebrow">Quick actions</p>
            <div style={{ display: 'grid', gap: 8 }}>
              <Link to="/profile/edit#projects" className="button button-secondary button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Add a project &amp; team</span><span>→</span>
              </Link>
              <Link to="/profile/edit#achievements" className="button button-secondary button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Log an achievement</span><span>→</span>
              </Link>
              <Link to="/app/saved" className="button button-secondary button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Saved items &amp; RSVPs</span><span>→</span>
              </Link>
              <Link to="/learn" className="button button-ghost button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Open learning hub</span><span>→</span>
              </Link>
              <Link to="/events" className="button button-ghost button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Browse hackathons &amp; events</span><span>→</span>
              </Link>
              <Link to="/mentorship" className="button button-ghost button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Find or become a mentor</span><span>→</span>
              </Link>
              <Link to="/opportunities" className="button button-ghost button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Curated opportunities</span><span>→</span>
              </Link>
              <Link to="/organizations" className="button button-ghost button-sm" style={{ justifyContent: 'space-between' }}>
                <span>Organizations &amp; clubs</span><span>→</span>
              </Link>
            </div>
          </div>

          <ProgressWidget user={user} />
          <DailyWarmupCard />
        </aside>
      </div>
    </section>
  )
}

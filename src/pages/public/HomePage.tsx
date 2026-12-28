import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../../components/layout/BrandLogo'
import EmptyState from '../../components/ui/EmptyState'
import ProjectCard from '../../components/cards/ProjectCard'
import {
  COMMUNITY,
  COMMUNITY_TOPICS,
  CONTACT_LEADS,
  CORE_BELIEFS,
  MEMBER_JOURNEY,
  MEMBER_OFFERINGS,
} from '../../data'
import {
  fetchPublicAchievements,
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function HomePage() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [achievementCount, setAchievementCount] = useState(0)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)

  useEffect(() => {
    if (!supabaseIsConfigured) return
    let active = true

    Promise.all([fetchPublicProfiles(), fetchPublicProjects(), fetchPublicAchievements()])
      .then(([profileRows, projectRows, achievementRows]) => {
        if (!active) return
        setProfiles(profileRows)
        setProjects(projectRows)
        setAchievementCount(achievementRows.length)
      })
      .catch(() => {
        // Landing page degrades gracefully when Supabase is unreachable or unconfigured
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  const profilesById = new Map(profiles.map((p) => [p.id, p]))
  const featuredProjects = projects.slice(0, 3)
  const recentMembers = profiles.slice(0, 3)

  return (
    <>
      {/* 1. Hero */}
      <section className="hero wrap">
        <div>
          <p className="eyebrow eyebrow-pill">
            <span className="live-dot" />
            Creative Engineering Community
          </p>
          <h1>
            Together, let’s <span className="text-gradient">code, create,</span> and conquer.
          </h1>
          <p className="hero-sub">{COMMUNITY.intro}</p>
          <p className="hero-motto">{COMMUNITY.motto}</p>

          <div className="hero-actions">
            <Link to="/signup" className="button button-primary">
              Join the community <span aria-hidden="true">→</span>
            </Link>
            <Link to="/projects" className="button button-secondary">
              Explore projects
            </Link>
            <Link to="/members" className="button button-ghost">
              Meet members
            </Link>
          </div>

          <div className="hero-disciplines" aria-label="Disciplines in our community">
            <span className="discipline-tag">Code</span>
            <span className="discipline-tag">Circuits</span>
            <span className="discipline-tag">Design</span>
            <span className="discipline-tag">Storytelling</span>
            <span className="discipline-tag">Teamwork</span>
          </div>
        </div>

        {/* Community Pulse Card */}
        <aside className="pulse-card" aria-label="Live community snapshot">
          <div className="pulse-header">
            <div className="pulse-header-logo">
              <BrandLogo variant="compact" showSubtitle={false} />
            </div>
            <span className="pulse-status-pill">
              <span className="live-dot" style={{ background: 'var(--status-success)', boxShadow: '0 0 0 3px rgba(52,211,153,0.18)' }} />
              Open community
            </span>
          </div>

          <div className="pulse-metrics">
            <div className="pulse-metric">
              <strong>{isLoading ? '—' : profiles.length}</strong>
              <small>Members</small>
            </div>
            <div className="pulse-metric">
              <strong>{isLoading ? '—' : projects.length}</strong>
              <small>Projects</small>
            </div>
            <div className="pulse-metric">
              <strong>{isLoading ? '—' : achievementCount}</strong>
              <small>Milestones</small>
            </div>
          </div>

          {recentMembers.length > 0 ? (
            <div className="pulse-preview-list">
              {recentMembers.map((member) => (
                <Link key={member.id} to={`/members/${member.slug}`} className="pulse-preview-item">
                  <span className="pulse-avatar" aria-hidden="true">
                    {member.display_name.trim().charAt(0).toUpperCase() || 'M'}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <b>{member.display_name}</b>
                    <span>{member.headline || 'Community member'}</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="pulse-preview-list">
              <div className="pulse-preview-item">
                <span className="pulse-avatar" aria-hidden="true">01</span>
                <div>
                  <b>Learn together</b>
                  <span>Workshops, roadmaps &amp; peer groups</span>
                </div>
              </div>
              <div className="pulse-preview-item">
                <span className="pulse-avatar" aria-hidden="true">02</span>
                <div>
                  <b>Build in teams</b>
                  <span>Real problems with fair contributor credit</span>
                </div>
              </div>
              <div className="pulse-preview-item">
                <span className="pulse-avatar" aria-hidden="true">03</span>
                <div>
                  <b>Show &amp; grow</b>
                  <span>Proof of work, feedback &amp; opportunities</span>
                </div>
              </div>
            </div>
          )}

          <div className="pulse-footer-note">
            <span>{COMMUNITY.tagline}</span>
            <Link to="/about" className="text-link" style={{ fontSize: 12.5 }}>
              Our mission →
            </Link>
          </div>
        </aside>
      </section>

      {/* 2. Who We Are & Core Beliefs */}
      <section className="section section-alt">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow eyebrow-amber">What we believe</p>
              <h2>Real engineering, beyond paper.</h2>
            </div>
            <p>{COMMUNITY.audience}</p>
          </div>

          <div className="grid-4">
            {CORE_BELIEFS.map((belief) => (
              <article key={belief.number} className="card card-amber-top">
                <span className="card-num">{belief.number}</span>
                <h3>{belief.title}</h3>
                <p>{belief.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Member Journey */}
      <section className="section">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">The member journey</p>
              <h2>From first line to giving back.</h2>
            </div>
            <p>Learning, training, and teamwork all lead to something people can actually use.</p>
          </div>

          <div className="journey-grid">
            {MEMBER_JOURNEY.map((item) => (
              <article key={item.step} className="journey-step">
                <div className="journey-step-num">{item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Live Community Projects Showcase */}
      <section className="section section-alt">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Projects &amp; teams</p>
              <h2>What the community is building.</h2>
            </div>
            <Link to="/projects" className="text-link">
              View all projects →
            </Link>
          </div>

          {featuredProjects.length > 0 ? (
            <div className="grid-3">
              {featuredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  author={profilesById.get(project.user_id)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Ready for the first wave of projects"
              description={
                supabaseIsConfigured
                  ? 'No public projects have been published yet. Sign in and share what you and your team are building.'
                  : 'Connect your Supabase project to show live community projects here. Meanwhile, explore our mission or start drafting your profile.'
              }
              action={
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                  <Link to="/profile/edit" className="button button-primary button-sm">
                    Share a project →
                  </Link>
                  <Link to="/about" className="button button-ghost button-sm">
                    Learn how teams run
                  </Link>
                </div>
              }
            />
          )}
        </div>
      </section>

      {/* 5. Topics & Focus Areas */}
      <section className="section">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Explore disciplines</p>
              <h2>Find your focus area.</h2>
            </div>
            <p>Browse members and projects across software, hardware, design, and entrepreneurship.</p>
          </div>

          <div className="topics-grid">
            {COMMUNITY_TOPICS.map((topic) => (
              <Link
                key={topic.slug}
                to={`/projects?topic=${encodeURIComponent(topic.slug)}`}
                className="topic-card"
              >
                <strong>{topic.name}</strong>
                <span>{topic.note}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. What Members Get */}
      <section className="section section-alt">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow eyebrow-amber">What we provide</p>
              <h2>Support at every stage of the build.</h2>
            </div>
            <Link to="/learn" className="text-link">
              Open learning hub →
            </Link>
          </div>

          <div className="grid-3">
            {MEMBER_OFFERINGS.slice(0, 6).map((item) => (
              <article key={item.title} className="card card-accent-top">
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
          <div style={{ marginTop: 22 }}>
            <Link to="/about#offerings" className="text-link">
              See all 12 ways we support members →
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Open to Collaboration & Leadership Contacts */}
      <section className="section">
        <div className="wrap">
          <div className="collab-banner">
            <div>
              <p className="eyebrow">Open to collaboration</p>
              <h2>We grow faster together.</h2>
              <p>
                We welcome colleges, startups, companies, other communities, and mentors who want to run workshops,
                co-host hackathons, bring real problem statements, or build jointly with our teams.
              </p>
              <div className="hero-actions">
                <Link to="/collaborate" className="button button-primary">
                  Partner with us →
                </Link>
                <Link to="/about#structure" className="button button-ghost">
                  Meet the team structure
                </Link>
              </div>
            </div>

            <div className="lead-mini-list">
              {CONTACT_LEADS.map((lead) => (
                <div key={lead.name} className="lead-mini-card">
                  <b>{lead.name}</b>
                  <span>{lead.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

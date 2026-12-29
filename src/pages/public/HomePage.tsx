import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ProjectCard from '../../components/cards/ProjectCard'
import EmptyState from '../../components/ui/EmptyState'
import {
  COMMUNITY,
  COMMUNITY_TOPICS,
  CONTACT_LEADS,
  CORE_BELIEFS,
  MEMBER_JOURNEY,
  getActiveCommunityChannels,
} from '../../data'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import {
  fetchCommunities,
  fetchCommunityStats,
  fetchPosts,
  getPostTypeClass,
  getPostTypeLabel,
  type Community,
  type CommunityPost,
  type CommunityStats,
} from '../../lib/communityFeedApi'
import { fetchOpenOpportunities, type OpportunityRow } from '../../lib/ecosystemApi'
import { formatCalendarDate, isSafeHttpUrl } from '../../lib/format'
import { fetchPublishedEvents, type PublicEvent } from '../../lib/hubsApi'
import { supabaseIsConfigured } from '../../lib/supabase'

function parseDateBlock(iso: string | null): { month: string; day: string } {
  if (!iso) return { month: 'TBD', day: '—' }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return { month: 'SOON', day: '•' }
  return {
    month: date.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
  }
}

export default function HomePage() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [communityStats, setCommunityStats] = useState<Map<string, CommunityStats>>(new Map())
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [opportunities, setOpportunities] = useState<OpportunityRow[]>([])
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)

  useEffect(() => {
    if (!supabaseIsConfigured) return
    let active = true

    Promise.all([
      fetchPublicProfiles().catch(() => []),
      fetchPublicProjects().catch(() => []),
      fetchCommunities().catch(() => []),
      fetchPosts({ limit: 5 }).catch(() => []),
      fetchPublishedEvents().catch(() => []),
      fetchOpenOpportunities().catch(() => []),
    ])
      .then(async ([profileRows, projectRows, commRows, postRows, eventRows, oppRows]) => {
        if (!active) return
        setProfiles(profileRows)
        setProjects(projectRows)
        setCommunities(commRows)
        setPosts(postRows)
        setEvents(eventRows)
        setOpportunities(oppRows.slice(0, 3))

        if (commRows.length > 0) {
          const statMap = await fetchCommunityStats(commRows.map((c) => c.id)).catch(() => new Map<string, CommunityStats>())
          if (active) setCommunityStats(statMap)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const communitiesById = useMemo(() => new Map(communities.map((c) => [c.id, c])), [communities])
  const featuredProjects = projects.slice(0, 3)
  const upcomingEvents = events.slice(0, 3)
  const spotlightSpaces = communities.slice(0, 7)
  const channels = getActiveCommunityChannels()

  return (
    <>
      {/* 1. Editorial Masthead + Live Upcoming Events Board */}
      <section className="hero wrap">
        <div className="stagger-1">
          <div className="masthead-kicker">
            <span className="live-dot" />
            <span>{COMMUNITY.name}</span>
            <span>·</span>
            <strong>Open builder community</strong>
          </div>

          <h1>A place for builders who ship beyond paper.</h1>
          <p className="hero-sub">{COMMUNITY.intro}</p>

          <div className="hero-actions">
            <Link to="/signup" className="button button-primary">
              Join the community →
            </Link>
            <Link to="/community" className="button button-secondary">
              Open discussions
            </Link>
            <Link to="/projects" className="button button-ghost">
              Browse projects
            </Link>
          </div>

          <div className="inline-stats" aria-label="Live community numbers">
            <div className="inline-stat">
              <strong>{isLoading ? '—' : profiles.length}</strong>
              <span>Members</span>
            </div>
            <div className="inline-stat">
              <strong>{isLoading ? '—' : projects.length}</strong>
              <span>Projects</span>
            </div>
            <div className="inline-stat">
              <strong>{isLoading ? '—' : communities.length || COMMUNITY_TOPICS.length}</strong>
              <span>Topic spaces</span>
            </div>
            <div className="inline-stat">
              <strong>{isLoading ? '—' : events.length}</strong>
              <span>Events</span>
            </div>
          </div>
        </div>

        <aside className="live-board stagger-2" aria-label="Upcoming events and community board">
          <div className="live-board-head">
            <span className="live-board-title">
              <span className="live-dot live-dot-amber" />
              On the calendar
            </span>
            <Link to="/events" className="text-link" style={{ fontSize: 12 }}>
              All events →
            </Link>
          </div>

          <div className="live-board-list">
            {isLoading ? (
              <div style={{ padding: 14, display: 'grid', gap: 10 }}>
                <div className="skeleton skeleton-row" />
                <div className="skeleton skeleton-row" />
                <div className="skeleton skeleton-row" />
              </div>
            ) : upcomingEvents.length > 0 ? (
              upcomingEvents.map((event) => {
                const { month, day } = parseDateBlock(event.start_at)
                return (
                  <Link key={event.id} to="/events" className="board-event-row">
                    <div className="date-block" aria-hidden="true">
                      <span>{month}</span>
                      <strong>{day}</strong>
                    </div>
                    <div className="board-event-copy">
                      <b>{event.title}</b>
                      <small>
                        {event.organizer} · {event.format.replace('_', ' ')}
                      </small>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div style={{ padding: 20 }}>
                <p className="text-muted" style={{ margin: 0, fontSize: 13.5 }}>
                  No upcoming sprints scheduled yet. Start a discussion in{' '}
                  <Link to="/community/hackathons-teams" className="text-link">Hackathons &amp; Teams</Link>.
                </p>
              </div>
            )}
          </div>

          <div className="live-board-foot">
            <span>{COMMUNITY.tagline}</span>
            <Link to="/learn" className="text-link" style={{ fontSize: 12 }}>
              Learning hub →
            </Link>
          </div>
        </aside>
      </section>

      {/* 2. The Community Square — Discussions + Active Spaces */}
      <section className="section section-alt">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Community square</p>
              <h2>Latest discussions &amp; spaces.</h2>
            </div>
            <Link to="/community" className="text-link">
              View full feed →
            </Link>
          </div>

          <div className="square-grid">
            <div className="feed-panel">
              {isLoading ? (
                <div style={{ padding: 16, display: 'grid', gap: 10 }}>
                  <div className="skeleton skeleton-row" />
                  <div className="skeleton skeleton-row" />
                  <div className="skeleton skeleton-row" />
                </div>
              ) : posts.length > 0 ? (
                posts.map((post) => {
                  const space = communitiesById.get(post.community_id)
                  const author = profilesById.get(post.author_id)
                  return (
                    <Link key={post.id} to={`/community/posts/${post.id}`} className="feed-row">
                      <div className="feed-row-meta">
                        <span className={getPostTypeClass(post.post_type)}>
                          {getPostTypeLabel(post.post_type)}
                        </span>
                        {space && <span>{space.name}</span>}
                        <span>·</span>
                        <span>{author?.display_name ?? 'Member'}</span>
                        <span>·</span>
                        <span className="mono">{formatCalendarDate(post.created_at.slice(0, 10))}</span>
                      </div>
                      <h3>{post.title}</h3>
                      <p>{post.body}</p>
                    </Link>
                  )
                })
              ) : (
                <div style={{ padding: 32, textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
                  <h3 style={{ fontSize: 17, margin: 0 }}>Start the first conversation</h3>
                  <p className="text-muted" style={{ maxWidth: 380, margin: 0, fontSize: 13.5 }}>
                    Introduce yourself in <strong>Introductions</strong>, share a rough prototype, or post an open
                    question in <strong>General / None</strong>.
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                    <Link to="/community/introductions" className="button button-primary button-sm">
                      Say hello →
                    </Link>
                    <Link to="/community" className="button button-ghost button-sm">
                      Open feed
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="space-index">
                {spotlightSpaces.length > 0 ? (
                  spotlightSpaces.map((space) => {
                    const stat = communityStats.get(space.id)
                    return (
                      <Link key={space.id} to={`/community/${space.slug}`} className="space-index-row">
                        <strong>{space.name}</strong>
                        <span>{stat ? `${stat.post_count} posts` : '0 posts'}</span>
                      </Link>
                    )
                  })
                ) : (
                  COMMUNITY_TOPICS.slice(0, 6).map((topic) => (
                    <Link key={topic.slug} to={`/projects?topic=${encodeURIComponent(topic.slug)}`} className="space-index-row">
                      <strong>{topic.name}</strong>
                      <span>→</span>
                    </Link>
                  ))
                )}
              </div>
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Link to="/community" className="text-link" style={{ fontSize: 13 }}>
                  Explore all {communities.length || COMMUNITY_TOPICS.length} spaces →
                </Link>
                <Link to="/guidelines" className="text-muted" style={{ fontSize: 12.5 }}>
                  Guidelines
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Projects & Builds Showcase */}
      <section className="section cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Built by members</p>
              <h2>Projects &amp; team showcases.</h2>
            </div>
            <Link to="/projects" className="text-link">
              All projects →
            </Link>
          </div>

          {isLoading ? (
            <div className="grid-3">
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
            </div>
          ) : featuredProjects.length > 0 ? (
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
                  ? 'Publish your project with a cover screenshot and fair teammate credit to feature it here.'
                  : 'Connect Supabase to display live community projects here.'
              }
              action={
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                  <Link to="/profile/edit#projects" className="button button-primary button-sm">
                    Share a project →
                  </Link>
                  <Link to="/members" className="button button-ghost button-sm">
                    Meet members
                  </Link>
                </div>
              }
            />
          )}

          {opportunities.length > 0 && (
            <div style={{ marginTop: 40, paddingTop: 32, borderTop: '1px solid var(--border)' }}>
              <div className="section-header" style={{ marginBottom: 18 }}>
                <div>
                  <p className="eyebrow eyebrow-amber">Curated programs</p>
                  <h2 style={{ fontSize: 22 }}>Open opportunities right now.</h2>
                </div>
                <Link to="/opportunities" className="text-link" style={{ fontSize: 13 }}>
                  See all →
                </Link>
              </div>
              <div className="grid-3">
                {opportunities.map((opp) => (
                  <article key={opp.id} className="card card-hover" style={{ display: 'grid', gap: 8 }}>
                    <div className="tag-list">
                      <span className="tag tag-cyan">{opp.opportunity_type.replace('_', ' ')}</span>
                      <span className="tag">{opp.work_mode}</span>
                    </div>
                    <h3 style={{ fontSize: 16.5, margin: 0 }}>{opp.title}</h3>
                    <p className="text-muted" style={{ fontSize: 12.5 }}>{opp.organization_name}</p>
                    {isSafeHttpUrl(opp.source_url) && (
                      <a
                        href={opp.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-link"
                        style={{ fontSize: 12.5, marginTop: 4 }}
                      >
                        Official source ↗
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. Ruled Editorial Manifesto (replaces repetitive SaaS card walls) */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="manifesto-grid">
            <div>
              <p className="eyebrow">How we work</p>
              <h2 style={{ fontSize: 'clamp(26px, 3vw, 34px)', marginBottom: 10 }}>
                Real engineering, without the fluff.
              </h2>
              <p className="text-secondary" style={{ fontSize: 14.5, maxWidth: 480, marginBottom: 24 }}>
                {COMMUNITY.audience}
              </p>

              <div className="ruled-list">
                {CORE_BELIEFS.map((belief) => (
                  <div key={belief.number} className="ruled-row">
                    <span className="ruled-num">{belief.number}</span>
                    <div>
                      <h3>{belief.title}</h3>
                      <p>{belief.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow eyebrow-amber">Your path here</p>
              <div className="journey-rail">
                {MEMBER_JOURNEY.map((item) => (
                  <div key={item.step} className="journey-rail-item">
                    <span>0{item.step}</span>
                    <div>
                      <b>{item.title}</b>
                      <small>{item.text}</small>
                    </div>
                  </div>
                ))}
                <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <Link to="/about" className="text-link" style={{ fontSize: 13 }}>
                    Read our full story &amp; 12 member offerings →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Compact Discipline Index + Grounded Leadership */}
      <section className="section cv-auto">
        <div className="wrap" style={{ display: 'grid', gap: 40 }}>
          <div>
            <div className="section-header" style={{ marginBottom: 16 }}>
              <div>
                <p className="eyebrow">Disciplines</p>
                <h2>Code, circuits, design &amp; ventures.</h2>
              </div>
              <Link to="/organizations" className="text-link" style={{ fontSize: 13 }}>
                Partner organizations →
              </Link>
            </div>
            <div className="discipline-index">
              {COMMUNITY_TOPICS.map((topic) => (
                <Link
                  key={topic.slug}
                  to={`/projects?topic=${encodeURIComponent(topic.slug)}`}
                  className="discipline-link"
                >
                  {topic.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="collab-strip">
            <div>
              <p className="eyebrow">Open to collaboration</p>
              <h2>Co-host a sprint, mentor a team, or bring a real problem.</h2>
              <p>
                We partner with colleges, startups, clubs, and mentors who care about hands-on prototypes and
                fair credit for student builders.
              </p>
              <div className="hero-actions">
                <Link to="/collaborate" className="button button-primary button-sm">
                  Partner with us →
                </Link>
                <Link to="/mentorship" className="button button-secondary button-sm">
                  Mentorship hub
                </Link>
                {channels.map((ch) => (
                  <a
                    key={ch.label}
                    href={ch.href}
                    className="button button-ghost button-sm"
                    target={ch.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel={ch.href.startsWith('mailto:') ? undefined : 'noreferrer'}
                  >
                    {ch.href.startsWith('mailto:') ? ch.href.replace(/^mailto:/, '') : ch.label}
                  </a>
                ))}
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

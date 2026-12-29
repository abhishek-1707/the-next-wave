import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberCard from '../../components/cards/MemberCard'
import ProjectCard from '../../components/cards/ProjectCard'
import EmptyState from '../../components/ui/EmptyState'
import {
  COMMUNITY,
  CONTACT_LEADS,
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

function parseDateChip(iso: string | null): { month: string; day: string } {
  if (!iso) return { month: 'OPEN', day: '•' }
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
          const statMap = await fetchCommunityStats(commRows.map((c) => c.id)).catch(
            () => new Map<string, CommunityStats>(),
          )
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
  const featuredEvents = events.slice(0, 3)
  const featuredProjects = projects.slice(0, 3)
  const spotlightMembers = profiles.slice(0, 4)
  const featuredSpaces = communities.slice(0, 8)
  const channels = getActiveCommunityChannels()

  return (
    <>
      {/* 1. Visual Discover Hero (Product Hunt / Luma / Discord Discover style) */}
      <section className="discover-hero-wrap wrap">
        <div className="discover-hero stagger-1">
          <div className="discover-hero-copy">
            <span className="eyebrow eyebrow-pill" style={{ alignSelf: 'flex-start', marginBottom: 0 }}>
              <span className="live-dot" />
              Welcome to {COMMUNITY.name}
            </span>

            <h1>Learn, build, and meet makers who ship.</h1>
            <p className="discover-hero-sub">
              A warm community hub for students, developers, designers, and mentors exploring code, circuits,
              open source, and hackathons together.
            </p>

            <div className="hero-actions">
              <Link to="/signup" className="button button-primary">
                Join free →
              </Link>
              <Link to="/community" className="button button-secondary">
                Explore community
              </Link>
            </div>

            <div className="hero-meta-strip">
              <span><strong>{isLoading ? '—' : communities.length || 18}</strong> spaces</span>
              <span><strong>{isLoading ? '—' : events.length}</strong> events</span>
              <span><strong>{isLoading ? '—' : projects.length}</strong> projects</span>
              <span><strong>{isLoading ? '—' : profiles.length}</strong> members</span>
            </div>
          </div>

          <div className="discover-hero-art">
            <img
              src="/banner-community.jpg"
              alt="Young builders, designers, and engineers collaborating around a sunlit studio table with laptops, circuit boards, and sketches"
            />
          </div>
        </div>

        <nav className="hub-shortcuts stagger-2" aria-label="Quick hub links">
          <Link to="/community" className="hub-shortcut">Discussions</Link>
          <Link to="/events" className="hub-shortcut">Events &amp; Hackathons</Link>
          <Link to="/projects" className="hub-shortcut">Project Showcase</Link>
          <Link to="/members" className="hub-shortcut">People</Link>
          <Link to="/learn" className="hub-shortcut">Learning Hub</Link>
          <Link to="/opportunities" className="hub-shortcut">Opportunities</Link>
          <Link to="/mentorship" className="hub-shortcut">Mentorship</Link>
          <Link to="/organizations" className="hub-shortcut">Clubs &amp; Orgs</Link>
        </nav>
      </section>

      {/* 2. Featured Events Showcase (Luma-style big cover cards) */}
      <section className="section">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow" style={{ color: 'var(--accent-terracotta)' }}>Happening around the community</p>
              <h2>Featured events &amp; hackathons</h2>
            </div>
            <Link to="/events" className="text-link">See all events →</Link>
          </div>

          {isLoading ? (
            <div className="grid-3">
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
              <div className="skeleton skeleton-card" />
            </div>
          ) : featuredEvents.length > 0 ? (
            <div className="grid-3">
              {featuredEvents.map((event) => {
                const { month, day } = parseDateChip(event.start_at)
                const bannerSrc = isSafeHttpUrl(event.banner_url) ? event.banner_url : '/banner-events.jpg'
                return (
                  <article key={event.id} className="event-visual-card">
                    <Link to="/events" className="event-visual-media">
                      <img src={bannerSrc} alt={event.title} loading="lazy" />
                      <div className="date-chip-float" aria-hidden="true">
                        <span>{month}</span>
                        <strong>{day}</strong>
                      </div>
                    </Link>
                    <div className="event-visual-body">
                      <div className="tag-list">
                        <span className="tag tag-terracotta">{event.event_type.replace('_', ' ')}</span>
                        <span className="tag">{event.format.replace('_', ' ')}</span>
                      </div>
                      <h3>
                        <Link to="/events">{event.title}</Link>
                      </h3>
                      <p>{event.description}</p>
                      <div className="event-visual-foot">
                        <span>By {event.organizer}</span>
                        <Link to="/events" className="text-link" style={{ fontSize: 12.5 }}>
                          RSVP →
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <EmptyState
              title="No upcoming events yet"
              description="Check back soon or co-host a workshop or hackathon with our community leads."
              action={<Link to="/collaborate" className="button button-secondary button-sm">Co-host an event →</Link>}
            />
          )}
        </div>
      </section>

      {/* 3. Discover Spaces (Discord Discover-style visual grid) */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Find your corner</p>
              <h2>Explore community spaces</h2>
              <p>Jump into General chat, introduce yourself, or connect around a focus area.</p>
            </div>
            <Link to="/community" className="text-link">
              All {communities.length || 18} spaces →
            </Link>
          </div>

          {isLoading ? (
            <div className="spaces-discover-grid">
              <div className="skeleton" style={{ height: 150 }} />
              <div className="skeleton" style={{ height: 150 }} />
              <div className="skeleton" style={{ height: 150 }} />
              <div className="skeleton" style={{ height: 150 }} />
            </div>
          ) : (
            <div className="spaces-discover-grid">
              {featuredSpaces.map((space, idx) => {
                const stat = communityStats.get(space.id)
                const tone = idx % 5
                return (
                  <Link key={space.id} to={`/community/${space.slug}`} className="space-discover-card">
                    <div
                      className="space-icon-badge"
                      style={{ background: `var(--tone-${tone}-bg)`, color: `var(--tone-${tone}-fg)` }}
                      aria-hidden="true"
                    >
                      {space.name.trim().charAt(0).toUpperCase()}
                    </div>
                    <h3>{space.name}</h3>
                    <p>{space.description}</p>
                    <div className="space-discover-meta">
                      {stat ? `${stat.post_count} post${stat.post_count === 1 ? '' : 's'} · ${stat.member_count} member${stat.member_count === 1 ? '' : 's'}` : 'Open space →'}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Featured Builds & Member Spotlights (Product Hunt style) */}
      <section className="section cv-auto">
        <div className="wrap" style={{ display: 'grid', gap: 44 }}>
          <div>
            <div className="section-header">
              <div>
                <p className="eyebrow eyebrow-amber">Showcase</p>
                <h2>Featured member projects</h2>
              </div>
              <Link to="/projects" className="text-link">Browse all projects →</Link>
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
                title="Be the first to showcase a project"
                description="Add a cover screenshot, tell the story of what you built, and credit every teammate fairly."
                action={<Link to="/profile/edit#projects" className="button button-primary button-sm">Share your project →</Link>}
              />
            )}
          </div>

          {spotlightMembers.length > 0 && (
            <div>
              <div className="section-header">
                <div>
                  <p className="eyebrow">People</p>
                  <h2>Members to meet</h2>
                </div>
                <Link to="/members" className="text-link">All members →</Link>
              </div>
              <div className="grid-4">
                {spotlightMembers.map((member) => (
                  <MemberCard key={member.id} profile={member} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. Community Feed + Curated Opportunities */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="square-grid">
            <div>
              <div className="section-header" style={{ marginBottom: 16 }}>
                <div>
                  <p className="eyebrow">Conversations</p>
                  <h2>Latest in the feed</h2>
                </div>
                <Link to="/community" className="text-link" style={{ fontSize: 13 }}>Open feed →</Link>
              </div>

              <div className="feed-panel">
                {isLoading ? (
                  <div style={{ padding: 16, display: 'grid', gap: 10 }}>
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
                          <span>· {author?.display_name ?? 'Member'}</span>
                          <span>· {formatCalendarDate(post.created_at.slice(0, 10))}</span>
                        </div>
                        <h3>{post.title}</h3>
                        <p>{post.body}</p>
                      </Link>
                    )
                  })
                ) : (
                  <div style={{ padding: 28, textAlign: 'center', display: 'grid', gap: 10, justifyItems: 'center' }}>
                    <h3 style={{ fontSize: 17, margin: 0 }}>Break the ice!</h3>
                    <p className="text-muted" style={{ maxWidth: 360, margin: 0, fontSize: 13.5 }}>
                      Post your intro in <strong>Introductions</strong> or drop a question in{' '}
                      <strong>General / None</strong>.
                    </p>
                    <Link to="/community/introductions" className="button button-primary button-sm">
                      Say hello →
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div>
              <div className="section-header" style={{ marginBottom: 16 }}>
                <div>
                  <p className="eyebrow eyebrow-amber">Opportunities</p>
                  <h2>Programs worth applying to</h2>
                </div>
                <Link to="/opportunities" className="text-link" style={{ fontSize: 13 }}>See all →</Link>
              </div>

              <div style={{ display: 'grid', gap: 12 }}>
                {opportunities.map((opp) => (
                  <article key={opp.id} className="card card-hover" style={{ display: 'grid', gap: 8 }}>
                    <div className="tag-list">
                      <span className="tag tag-cyan">{opp.opportunity_type.replace('_', ' ')}</span>
                      <span className="tag">{opp.work_mode}</span>
                    </div>
                    <h3 style={{ fontSize: 16, margin: 0 }}>{opp.title}</h3>
                    <p className="text-muted" style={{ fontSize: 12.5 }}>{opp.organization_name}</p>
                    {isSafeHttpUrl(opp.source_url) && (
                      <a href={opp.source_url} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12.5 }}>
                        Official source ↗
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Grounded Leadership & Collaboration Strip */}
      <section className="section cv-auto">
        <div className="wrap">
          <div className="collab-strip">
            <div>
              <p className="eyebrow">Built by students &amp; makers</p>
              <h2>Want to co-host a sprint, mentor, or collaborate?</h2>
              <p>
                We welcome colleges, clubs, startups, mentors, and curious beginners who want to learn in public
                and build real prototypes together.
              </p>
              <div className="hero-actions">
                <Link to="/collaborate" className="button button-primary button-sm">
                  Collaborate with us →
                </Link>
                <Link to="/about" className="button button-secondary button-sm">
                  About The Next Wave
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

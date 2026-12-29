import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberCard from '../../components/cards/MemberCard'
import ProjectCard from '../../components/cards/ProjectCard'
import DailyWarmupCard from '../../components/home/DailyWarmupCard'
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

const CORE_MODULES = [
  {
    num: '01',
    title: 'Web & App Development',
    desc: 'Frontend, backend, APIs, mobile apps, and production deployments.',
    to: '/community/web-dev',
  },
  {
    num: '02',
    title: 'AI, ML & Data Science',
    desc: 'Applied ML, SQL, notebooks, evaluation, and practical agents.',
    to: '/community/ai-ml',
  },
  {
    num: '03',
    title: 'CP & Problem Solving',
    desc: 'DSA sheets, contests, algorithms, and interview preparation.',
    to: '/community/competitive-programming',
  },
  {
    num: '04',
    title: 'Cybersecurity & Systems',
    desc: 'App security, CTFs, Linux, Docker, cloud, and DevOps.',
    to: '/community/cybersecurity',
  },
  {
    num: '05',
    title: 'Hardware, Robotics & IoT',
    desc: 'Microcontrollers, sensors, PCBs, circuits, and automation.',
    to: '/community/robotics-iot',
  },
  {
    num: '06',
    title: 'Design, OSS & Ventures',
    desc: 'UI/UX, open-source PRs, product thinking, and founder sprints.',
    to: '/community/open-source',
  },
]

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
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)

  useEffect(() => {
    if (!supabaseIsConfigured) return
    let active = true

    Promise.all([
      fetchPublicProfiles().catch(() => []),
      fetchPublicProjects().catch(() => []),
      fetchCommunities().catch(() => []),
      fetchPosts({ limit: 4 }).catch(() => []),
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
  const totalPosts = useMemo(
    () => [...communityStats.values()].reduce((acc, s) => acc + s.post_count, 0),
    [communityStats],
  )

  const featuredEvents = events.slice(0, 3)
  const featuredProjects = projects.slice(0, 3)
  const spotlightMembers = profiles.slice(0, 4)
  const channels = getActiveCommunityChannels()
  const emailChannel = channels.find((ch) => ch.href.startsWith('mailto:'))
  const emailAddress = emailChannel ? emailChannel.href.replace(/^mailto:/, '') : ''

  async function handleCopyEmail() {
    if (!emailAddress) return
    try {
      await navigator.clipboard.writeText(emailAddress)
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 1800)
    } catch {
      // Clipboard blocked; mailto link remains available
    }
  }

  return (
    <>
      {/* 1. Confident Club Hero + Full-Width Live Status Strip */}
      <section className="discover-hero-wrap wrap">
        <div className="discover-hero stagger-1">
          <div className="discover-hero-copy">
            <span className="club-kicker">
              <span className="live-dot" />
              {COMMUNITY.name} · Open to all builders
            </span>

            <h1>Learn. Build. Connect. Grow.</h1>
            <p className="discover-hero-sub">
              A creative engineering collective for students, developers, designers, and mentors turning real
              problems into working software, circuits, and open-source projects.
            </p>

            <div className="hero-actions">
              <Link to="/signup" className="button button-primary">
                Join the community →
              </Link>
              <Link to="/projects" className="button button-secondary">
                Explore projects
              </Link>
              <Link to="/community" className="button button-ghost">
                Discussions
              </Link>
            </div>
          </div>

          <div className="discover-hero-art">
            <img
              src="/banner-community.jpg"
              alt="Builders, designers, and engineers collaborating around a sunlit studio table"
            />
          </div>
        </div>

        <div className="club-stats-bar stagger-2" aria-label="Community stats">
          <div className="club-stat-cell">
            <strong>{isLoading ? '—' : communities.length || 18}</strong>
            <span>topic spaces</span>
          </div>
          <div className="club-stat-cell">
            <strong>{isLoading ? '—' : events.length}</strong>
            <span>published events</span>
          </div>
          <div className="club-stat-cell">
            <strong>{isLoading ? '—' : projects.length}</strong>
            <span>projects showcased</span>
          </div>
          <div className="club-stat-cell">
            <strong>{isLoading ? '—' : totalPosts}</strong>
            <span>community posts</span>
          </div>
          <div className="club-stat-cell club-stat-open">
            <strong>All levels</strong>
            <span>curiosity &amp; drive matter most</span>
          </div>
        </div>
      </section>

      {/* 2. Recent Activity + Daily Builder Warmup */}
      <section className="section">
        <div className="wrap">
          <div className="pulse-split">
            <div>
              <div className="section-header" style={{ marginBottom: 16 }}>
                <div>
                  <p className="eyebrow">Community pulse</p>
                  <h2>Recent activity &amp; discussions</h2>
                </div>
                <Link to="/community" className="text-link" style={{ fontSize: 13 }}>
                  Open feed →
                </Link>
              </div>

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
                          <span>· {author?.display_name ?? 'Member'}</span>
                          <span>· {formatCalendarDate(post.created_at.slice(0, 10))}</span>
                        </div>
                        <h3>{post.title}</h3>
                        <p>{post.body}</p>
                      </Link>
                    )
                  })
                ) : (
                  <div className="activity-timeline">
                    {featuredEvents.slice(0, 2).map((ev) => (
                      <Link key={ev.id} to="/events" className="activity-item">
                        <span className="activity-dot" aria-hidden="true" />
                        <div>
                          <b>{ev.title}</b>
                          <small>{ev.event_type.replace('_', ' ')} · {ev.organizer}</small>
                        </div>
                      </Link>
                    ))}
                    {opportunities.slice(0, 2).map((opp) => (
                      <Link key={opp.id} to="/opportunities" className="activity-item">
                        <span className="activity-dot activity-dot-amber" aria-hidden="true" />
                        <div>
                          <b>{opp.title}</b>
                          <small>{opp.opportunity_type.replace('_', ' ')} · {opp.organization_name}</small>
                        </div>
                      </Link>
                    ))}
                    <div className="activity-cta-row">
                      <span>No posts yet — break the ice in <strong>Introductions</strong> or <strong>General / None</strong>.</span>
                      <Link to="/community/introductions" className="button button-primary button-sm">
                        Say hello →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <DailyWarmupCard />
          </div>
        </div>
      </section>

      {/* 3. Numbered Technical Modules (01..06) */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Technical modules</p>
              <h2>Pick a track, learn and build with people in it.</h2>
            </div>
            <Link to="/community" className="text-link">
              All {communities.length || 18} spaces →
            </Link>
          </div>

          <div className="modules-grid">
            {CORE_MODULES.map((mod) => (
              <Link key={mod.num} to={mod.to} className="module-card">
                <span className="module-num">{mod.num}</span>
                <h3>{mod.title}</h3>
                <p>{mod.desc}</p>
                <span className="module-arrow">Open space →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Events Showcase */}
      <section className="section cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow" style={{ color: 'var(--accent-terracotta)' }}>Join us at our</p>
              <h2>Events &amp; hackathons</h2>
            </div>
            <Link to="/events" className="text-link">All events →</Link>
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

      {/* 5. Projects Showcase */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow eyebrow-amber">What we’re building</p>
              <h2>Projects &amp; showcases</h2>
            </div>
            <Link to="/projects" className="text-link">All projects →</Link>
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
              title="First wave of builds coming soon"
              description="Publish your project with a cover screenshot and fair teammate credit to showcase it on the homepage."
              action={<Link to="/profile/edit#projects" className="button button-primary button-sm">Share a project →</Link>}
            />
          )}
        </div>
      </section>

      {/* 6. Who Runs It + Community Members */}
      <section className="section cv-auto">
        <div className="wrap">
          <div className="section-header">
            <div>
              <p className="eyebrow">Who runs it</p>
              <h2>Core leads &amp; builders</h2>
            </div>
            <Link to="/members" className="text-link">Meet members →</Link>
          </div>

          <div className="grid-2" style={{ marginBottom: spotlightMembers.length > 0 ? 24 : 0 }}>
            {CONTACT_LEADS.map((lead, idx) => (
              <div key={lead.name} className="team-lead-card">
                <div className={`avatar-circle avatar-tone-${idx % 5}`} aria-hidden="true">
                  {lead.name.charAt(0)}
                </div>
                <div>
                  <strong>{lead.name}</strong>
                  <span className="team-lead-role">{lead.role}</span>
                  <p>{lead.focus}</p>
                </div>
              </div>
            ))}
          </div>

          {spotlightMembers.length > 0 && (
            <div className="grid-4">
              {spotlightMembers.map((member) => (
                <MemberCard key={member.id} profile={member} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Partner With Us · Build With Us */}
      <section className="section section-alt cv-auto">
        <div className="wrap">
          <div className="partner-band">
            <div>
              <p className="eyebrow eyebrow-amber">For colleges, startups &amp; mentors</p>
              <h2>Partner with us. Build with us.</h2>
              <p>
                We run workshops, weekend build sprints, and collaborative prototypes with partner clubs,
                companies, and mentors. Reach out about problem statements, mentorship, or co-hosting an event.
              </p>
              <div className="hero-actions">
                <Link to="/collaborate" className="button button-primary">
                  Explore collaboration →
                </Link>
                <Link to="/mentorship" className="button button-secondary">
                  Mentorship hub
                </Link>
                {emailAddress && (
                  <button type="button" className="button button-ghost" onClick={() => { void handleCopyEmail() }}>
                    {copiedEmail ? '✓ Email copied' : emailAddress}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

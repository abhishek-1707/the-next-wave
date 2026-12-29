import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberCard from '../../components/cards/MemberCard'
import ProjectCard from '../../components/cards/ProjectCard'
import DailyWarmupCard from '../../components/home/DailyWarmupCard'
import { ParallaxBand, Reveal, StaggerGroup, StaggerItem, TiltCard } from '../../components/motion/MotionPrimitives'
import TextReveal from '../../components/motion/TextReveal'
import Badge from '../../components/ui/Badge'
import SectionHeader from '../../components/ui/SectionHeader'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import HeroVisualFallback from '../../components/webgl/HeroVisualFallback'
import WebGLErrorBoundary from '../../components/webgl/WebGLErrorBoundary'
import { shouldEnableWebGL } from '../../components/webgl/webglSupport'
import { COMMUNITY, CONTACT_LEADS, getActiveCommunityChannels } from '../../data'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import {
  fetchCommunities,
  fetchPosts,
  getPostTypeLabel,
  type Community,
  type CommunityPost,
} from '../../lib/communityFeedApi'
import { formatCalendarDate } from '../../lib/format'
import { fetchLearningResources, fetchPublishedEvents, type PublicEvent } from '../../lib/hubsApi'
import { supabaseIsConfigured } from '../../lib/supabase'

const WaveNetworkScene = lazy(() => import('../../components/webgl/WaveNetworkScene'))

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

function parseEventPoster(event: PublicEvent, index: number): { label: string; headline: string } {
  if (event.start_at) {
    const date = new Date(event.start_at)
    if (!Number.isNaN(date.getTime())) {
      return {
        label: date.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
        headline: String(date.getDate()).padStart(2, '0'),
      }
    }
  }
  const num = String(index + 1).padStart(2, '0')
  if (event.event_type === 'hackathon') return { label: `EVENT ${num} · ONGOING`, headline: 'Open Season' }
  if (event.event_type === 'community_session') return { label: `EVENT ${num} · RECURRING`, headline: 'Live Sessions' }
  return { label: `EVENT ${num} · OPEN`, headline: event.organizer }
}

export default function HomePage() {
  const { pushToast } = useToast()
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [events, setEvents] = useState<PublicEvent[]>([])
  const [resourceCount, setResourceCount] = useState(0)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [webglAllowed, setWebglAllowed] = useState(false)
  const [webglReady, setWebglReady] = useState(false)

  useEffect(() => {
    setWebglAllowed(shouldEnableWebGL())
  }, [])

  useEffect(() => {
    if (!supabaseIsConfigured) return
    let active = true

    Promise.all([
      fetchPublicProfiles().catch(() => []),
      fetchPublicProjects().catch(() => []),
      fetchCommunities().catch(() => []),
      fetchPosts({ limit: 4 }).catch(() => []),
      fetchPublishedEvents().catch(() => []),
      fetchLearningResources().catch(() => []),
    ])
      .then(([profileRows, projectRows, commRows, postRows, eventRows, resourceRows]) => {
        if (!active) return
        setProfiles(profileRows)
        setProjects(projectRows)
        setCommunities(commRows)
        setPosts(postRows)
        setEvents(eventRows)
        setResourceCount(resourceRows.length)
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
  const channels = getActiveCommunityChannels()
  const emailChannel = channels.find((ch) => ch.href.startsWith('mailto:'))
  const emailAddress = emailChannel ? emailChannel.href.replace(/^mailto:/, '') : ''

  async function handleCopyEmail() {
    if (!emailAddress) return
    try {
      await navigator.clipboard.writeText(emailAddress)
      setCopiedEmail(true)
      pushToast(`Copied ${emailAddress}`, 'success')
      window.setTimeout(() => setCopiedEmail(false), 1800)
    } catch {
      pushToast('Clipboard blocked — use the email link directly.', 'info')
    }
  }

  return (
    <div className="fluid-flow">
      {/* Continuous seamless Hero flowing straight into live numbers */}
      <section className="open-hero">
        <div className="open-hero-webgl-layer" aria-hidden="true">
          {!webglReady && <HeroVisualFallback />}
          {webglAllowed && (
            <WebGLErrorBoundary fallback={<HeroVisualFallback />}>
              <Suspense fallback={null}>
                <WaveNetworkScene onReady={() => setWebglReady(true)} />
              </Suspense>
            </WebGLErrorBoundary>
          )}
        </div>

        <div className="wrap">
          <div className="open-hero-inner stagger-1">
            <span className="open-hero-kicker">
              <span className="live-dot" />
              {COMMUNITY.name} · Open Engineering Collective
            </span>

            <h1>
              <TextReveal delay={0.02}>Learn. Build.</TextReveal>
              <br />
              <TextReveal delay={0.12}>
                Connect. <span className="text-gradient">Grow.</span>
              </TextReveal>
            </h1>

            <p className="open-hero-sub">
              A focused ecosystem where students, developers, designers, and mentors turn real problems
              into shipped software, circuits, and open-source projects.
            </p>

            <div className="open-hero-actions">
              <Link to="/signup" className="button button-primary button-lg">
                Join the community →
              </Link>
              <Link to="/projects" className="button button-secondary button-lg">
                Explore projects
              </Link>
            </div>
          </div>

          <div className="telemetry-strip stagger-2" aria-label="Ecosystem overview">
            <div className="telemetry-grid">
              <div className="telemetry-cell">
                <strong>{isLoading ? '—' : communities.length || 18}</strong>
                <span>topic spaces</span>
              </div>
              <div className="telemetry-cell">
                <strong>{isLoading ? '—' : events.length}</strong>
                <span>live events</span>
              </div>
              <div className="telemetry-cell">
                <strong>{isLoading ? '—' : resourceCount}</strong>
                <span>curated guides</span>
              </div>
              <div className="telemetry-cell">
                <strong>{projects.length > 0 ? projects.length : 'Cohort 01'}</strong>
                <span>{projects.length > 0 ? 'shipped builds' : 'now welcoming'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flowing Activity + Warmup (no outer wall, no dividers) */}
      <div className="fluid-band wrap">
        <div className="pulse-split">
          <Reveal>
            <SectionHeader
              eyebrow="Community pulse"
              title="Live signal across the ecosystem"
              action={<Link to="/community" className="text-link">Open feed →</Link>}
            />

            {isLoading ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <Skeleton variant="row" count={3} />
              </div>
            ) : posts.length > 0 ? (
              <div className="activity-list-open">
                {posts.map((post, idx) => {
                  const space = communitiesById.get(post.community_id)
                  const author = profilesById.get(post.author_id)
                  return (
                    <Link key={post.id} to={`/community/posts/${post.id}`} className="activity-row-open">
                      <span className="activity-row-idx">{String(idx + 1).padStart(2, '0')}</span>
                      <div className="activity-row-body">
                        <strong>{post.title}</strong>
                        <span>
                          {getPostTypeLabel(post.post_type)}
                          {space ? ` · ${space.name}` : ''}
                          {` · ${author?.display_name ?? 'Member'} · ${formatCalendarDate(post.created_at.slice(0, 10))}`}
                        </span>
                      </div>
                      <span className="activity-row-arrow" aria-hidden="true">→</span>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="activity-list-open">
                {featuredEvents.map((ev, idx) => (
                  <Link key={ev.id} to="/events" className="activity-row-open">
                    <span className="activity-row-idx">{String(idx + 1).padStart(2, '0')}</span>
                    <div className="activity-row-body">
                      <strong>{ev.title}</strong>
                      <span>{ev.event_type.replace(/_/g, ' ')} · {ev.organizer}</span>
                    </div>
                    <span className="activity-row-arrow" aria-hidden="true">→</span>
                  </Link>
                ))}
                <Link to="/community/introductions" className="activity-row-open">
                  <span className="activity-row-idx">→</span>
                  <div className="activity-row-body">
                    <strong>Introduce yourself in the community feed</strong>
                    <span>Start the first thread in Introductions or General / None.</span>
                  </div>
                  <span className="activity-row-arrow" aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </Reveal>

          <Reveal delay={0.08}>
            <DailyWarmupCard />
          </Reveal>
        </div>
      </div>

      {/* Floating Staggered Tracks with Gentle Scroll Parallax */}
      <div className="fluid-band wrap">
        <SectionHeader
          eyebrow="Technical modules"
          title="Six tracks. Eighteen spaces. Pick where you ship."
          action={<Link to="/community" className="text-link">All {communities.length || 18} spaces →</Link>}
        />

        <ParallaxBand offset={14}>
          <StaggerGroup className="matrix-grid">
            {CORE_MODULES.map((mod) => (
              <StaggerItem key={mod.num}>
                <Link to={mod.to} className="matrix-cell" style={{ height: '100%' }}>
                  <span className="matrix-num">{mod.num}</span>
                  <h3>{mod.title}</h3>
                  <p>{mod.desc}</p>
                  <span className="matrix-foot">Enter track →</span>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </ParallaxBand>
      </div>

      {/* Floating Soft-Glow Event Posters */}
      <div className="fluid-band wrap">
        <SectionHeader
          eyebrow="Schedule"
          title="Events & hackathons"
          action={<Link to="/events" className="text-link">All events →</Link>}
        />

        {isLoading ? (
          <div className="grid-3">
            <Skeleton variant="card" count={3} />
          </div>
        ) : featuredEvents.length > 0 ? (
          <StaggerGroup className="event-poster-grid">
            {featuredEvents.map((event, idx) => {
              const poster = parseEventPoster(event, idx)
              return (
                <StaggerItem key={event.id}>
                  <article className="event-poster-card">
                    <Link to="/events" className="event-poster-top">
                      <div className="tag-list" style={{ position: 'relative', zIndex: 1 }}>
                        <Badge tone="accent">{event.event_type.replace(/_/g, ' ')}</Badge>
                        <Badge>{event.format.replace(/_/g, ' ')}</Badge>
                      </div>
                      <div className="event-poster-date">
                        <span>{poster.label}</span>
                        {poster.headline}
                      </div>
                    </Link>
                    <div className="event-poster-body">
                      <h3><Link to="/events">{event.title}</Link></h3>
                      <p>{event.description}</p>
                      <div className="event-poster-foot">
                        <span>By {event.organizer}</span>
                        <Link to="/events" className="text-link" style={{ fontSize: 12.5 }}>Details →</Link>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              )
            })}
          </StaggerGroup>
        ) : (
          <div className="editorial-invite">
            <div>
              <h3>Events calendar is open for proposals.</h3>
              <p>Co-host a workshop, sprint, or hackathon with our community leads.</p>
            </div>
            <Link to="/collaborate" className="button button-secondary">Co-host an event →</Link>
          </div>
        )}
      </div>

      {/* Seamless Projects Callout / Gallery */}
      <div className="fluid-band wrap">
        <SectionHeader
          eyebrow="Proof of work"
          title="Projects & showcases"
          action={<Link to="/projects" className="text-link">All projects →</Link>}
        />

        {isLoading ? (
          <div className="grid-3">
            <Skeleton variant="card" count={3} />
          </div>
        ) : featuredProjects.length > 0 ? (
          <StaggerGroup className="grid-3">
            {featuredProjects.map((project) => (
              <StaggerItem key={project.id}>
                <TiltCard maxDeg={3.5}>
                  <ProjectCard project={project} author={profilesById.get(project.user_id)} />
                </TiltCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        ) : (
          <Reveal>
            <div className="editorial-invite">
              <div>
                <h3>First wave of builds is forming now.</h3>
                <p>
                  Ship a working project, attach a cover screenshot, and credit every teammate who contributed
                  to feature it here on the homepage.
                </p>
              </div>
              <Link to="/profile/edit#projects" className="button button-primary">
                Share the first build →
              </Link>
            </div>
          </Reveal>
        )}
      </div>

      {/* Floating Leads Cards (no dividers) */}
      <div className="fluid-band wrap">
        <SectionHeader
          eyebrow="Leadership"
          title="Built by real community leads"
          action={<Link to="/members" className="text-link">Directory →</Link>}
        />

        <Reveal>
          <div className="leads-row">
            {CONTACT_LEADS.map((lead, idx) => (
              <div key={lead.name} className="lead-open-cell">
                <div className={`avatar-circle avatar-tone-${idx % 5}`} aria-hidden="true">
                  {lead.name.charAt(0)}
                </div>
                <div>
                  <strong>{lead.name}</strong>
                  <span>{lead.role}</span>
                  <p>{lead.focus}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>

        {spotlightMembers.length > 0 && (
          <div className="grid-4" style={{ marginTop: 28 }}>
            {spotlightMembers.map((member) => (
              <MemberCard key={member.id} profile={member} />
            ))}
          </div>
        )}
      </div>

      {/* Atmospheric Horizon dissolving into Footer */}
      <div className="closing-horizon">
        <div className="wrap">
          <Reveal>
            <div className="closing-horizon-inner">
              <p className="eyebrow" style={{ margin: 0 }}>Colleges · Startups · Mentors</p>
              <h2>Partner with us.<br />Build with us.</h2>
              <p>
                We run workshops, weekend build sprints, and collaborative prototypes with partner clubs,
                companies, and mentors. Reach out to collaborate on problem statements or events.
              </p>
              <div className="open-hero-actions">
                <Link to="/collaborate" className="button button-primary button-lg">
                  Explore collaboration →
                </Link>
                <Link to="/mentorship" className="button button-secondary button-lg">
                  Mentorship hub
                </Link>
                {emailAddress && (
                  <button type="button" className="button button-ghost button-lg" onClick={() => { void handleCopyEmail() }}>
                    {copiedEmail ? '✓ Email copied' : emailAddress}
                  </button>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  )
}

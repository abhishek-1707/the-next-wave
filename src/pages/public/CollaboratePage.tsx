import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ProjectCard from '../../components/cards/ProjectCard'
import { Reveal, StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import SectionHeader from '../../components/ui/SectionHeader'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/Toast'
import { COLLABORATION_WAYS, CONTACT_LEADS, getActiveCommunityChannels } from '../../data'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function CollaboratePage() {
  const { pushToast } = useToast()
  const channels = getActiveCommunityChannels()
  const emailChannel = channels.find((ch) => ch.href.startsWith('mailto:'))
  const emailAddress = emailChannel ? emailChannel.href.replace(/^mailto:/, '') : ''
  const [copied, setCopied] = useState(false)
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    Promise.all([
      fetchPublicProjects().catch(() => []),
      fetchPublicProfiles().catch(() => []),
    ])
      .then(([projRows, profRows]) => {
        if (!active) return
        setProjects(projRows.filter((p) => p.project_status === 'recruiting' || p.project_status === 'building'))
        setProfiles(profRows)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])

  async function copyEmail() {
    if (!emailAddress) return
    try {
      await navigator.clipboard.writeText(emailAddress)
      setCopied(true)
      pushToast(`Copied ${emailAddress}`, 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      pushToast('Clipboard blocked — use the email link below.', 'info')
    }
  }

  return (
    <section className="page-shell wrap">
      <div className="editorial-flow">
        {/* Borderless Header (zero cartoon banner!) */}
        <PageHeader
          eyebrow="Open to collaboration"
          title="Team up. Build with us."
          description="Discover teams actively recruiting contributors, request to join real builds, or partner with Next Wave for workshops, sprints, and mentorship."
          stats={[
            { value: isLoading ? '—' : projects.length, label: 'active teams' },
            { value: '05', label: 'partner tracks' },
            { value: '02', label: 'community leads' },
          ]}
          actions={
            <>
              <a href="#open-teams" data-glass="" className="nw-glass-btn nw-glass-btn-primary">Browse open teams →</a>
              <a href="#contacts" data-glass="" className="nw-glass-btn">Contact leads</a>
              {emailAddress && (
                <button type="button" data-glass="" className="nw-glass-btn nw-glass-btn-ghost" onClick={() => { void copyEmail() }}>
                  {copied ? '✓ Email copied' : emailAddress}
                </button>
              )}
            </>
          }
        />

        {/* Open Recruiting Teams */}
        <div id="open-teams">
          <SectionHeader
            eyebrow="Team discovery"
            title="Projects open to collaborators"
            description="Open any project to inspect its tech stack, roles needed, and send a join request directly to the lead."
            action={<Link to="/projects" className="text-link">All projects →</Link>}
          />
          {isLoading ? (
            <div className="grid-3">
              <Skeleton variant="card" count={3} />
            </div>
          ) : projects.length > 0 ? (
            <StaggerGroup className="grid-3">
              {projects.slice(0, 6).map((project) => (
                <StaggerItem key={project.id}>
                  <ProjectCard project={project} author={profilesById.get(project.user_id)} />
                </StaggerItem>
              ))}
            </StaggerGroup>
          ) : (
            <EmptyState
              title="No teams currently recruiting"
              description="Start the next build and mark its status as Recruiting so peers can send join requests right here."
              action={
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
                  <Link to="/profile/edit#projects" data-glass="" className="nw-glass-btn nw-glass-btn-primary nw-glass-btn-sm">Start a project →</Link>
                  <Link to="/members" data-glass="" className="nw-glass-btn nw-glass-btn-sm">Find teammates</Link>
                </div>
              }
            />
          )}
        </div>

        {/* Partner Tracks — Open Typographic Index (zero boxes!) */}
        <div>
          <SectionHeader eyebrow="Partnerships" title="Ways to work with us" />
          <StaggerGroup className="type-index-grid">
            {COLLABORATION_WAYS.map((item) => (
              <StaggerItem key={item.number}>
                <div className="type-index-row">
                  <span className="type-index-num">{item.number}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Open Floating Contact Leads */}
        <Reveal>
          <div id="contacts">
            <SectionHeader eyebrow="Contact our leads" title="Get in touch" />
            <div className="leads-row">
              {CONTACT_LEADS.map((lead, idx) => (
                <article key={lead.name} data-glass="" className="lead-open-cell">
                  <div className={`avatar-circle avatar-tone-${idx % 5}`} aria-hidden="true">
                    {lead.name.charAt(0)}
                  </div>
                  <div>
                    <strong>{lead.name}</strong>
                    <span>{lead.role}</span>
                    <p>{lead.focus}</p>
                  </div>
                </article>
              ))}
            </div>
            {channels.length > 0 && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
                {channels.map((ch) => (
                  <a
                    key={ch.label}
                    href={ch.href}
                    target={ch.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel={ch.href.startsWith('mailto:') ? undefined : 'noreferrer'}
                    className="nw-glass-btn nw-glass-btn-sm"
                    data-glass=""
                    style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                  >
                    {ch.label} {ch.href.startsWith('mailto:') ? '' : '↗'}
                  </a>
                ))}
              </div>
            )}
            <p className="text-muted" style={{ marginTop: 18, fontSize: 13.5 }}>
              Prefer to dive right in?{' '}
              <Link to="/signup" className="text-link">Create a member account</Link> and share what you want to learn or build.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

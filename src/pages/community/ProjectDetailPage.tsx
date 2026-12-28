import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import {
  fetchProjectById,
  fetchPublicProfiles,
  getProjectStatusClass,
  getProjectStatusLabel,
  isSafeHttpUrl,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function ProjectDetailPage() {
  const { id = '' } = useParams()
  const [project, setProject] = useState<PublicProject | null>(null)
  const [author, setAuthor] = useState<PublicProfile | null>(null)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabaseIsConfigured || !id) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)

    Promise.all([fetchProjectById(id), fetchPublicProfiles()])
      .then(([proj, profiles]) => {
        if (!active) return
        setProject(proj)
        if (proj) {
          setAuthor(profiles.find((p) => p.id === proj.user_id) ?? null)
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load this project.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [id])

  if (!supabaseIsConfigured) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState
          title="Supabase is not connected yet"
          description="Connect your Supabase project in .env.local to view project details."
        />
      </section>
    )
  }

  if (isLoading) {
    return (
      <section className="page-shell wrap">
        <EmptyState title="Loading project…" description="Fetching project details and team contributions." />
      </section>
    )
  }

  if (error) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState title="Could not load project" description={error} variant="error" />
      </section>
    )
  }

  if (!project) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState title="Project not found" description="This project may have been removed or belongs to a private profile." />
      </section>
    )
  }

  const members = (project.team_members ?? []).filter((m) => m.name || m.contribution)

  return (
    <section className="page-shell wrap">
      <Link to="/projects" className="breadcrumb">← Back to projects</Link>

      <article className="prose-panel" style={{ maxWidth: 920 }}>
        <div className="tag-list">
          <span className={getProjectStatusClass(project.project_status)}>
            {getProjectStatusLabel(project.project_status)}
          </span>
          {(project.topics ?? []).map((topic) => (
            <Link key={topic} to={`/projects?topic=${encodeURIComponent(topic)}`} className="tag tag-cyan">
              {topic}
            </Link>
          ))}
        </div>

        <div>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', marginBottom: 10 }}>{project.title}</h1>
          {author && (
            <p className="text-muted" style={{ margin: 0 }}>
              Posted by{' '}
              <Link to={`/members/${author.slug}`} className="text-link">
                {author.display_name}
              </Link>
            </p>
          )}
        </div>

        {project.description && (
          <div>
            <h2>About the project</h2>
            <p>{project.description}</p>
          </div>
        )}

        {project.contribution && (
          <div>
            <h2>Creator’s contribution</h2>
            <p>{project.contribution}</p>
          </div>
        )}

        {project.technologies && project.technologies.length > 0 && (
          <div>
            <h2>Technologies &amp; tools</h2>
            <div className="tag-list">
              {project.technologies.map((tech) => (
                <span key={tech} className="tag">{tech}</span>
              ))}
            </div>
          </div>
        )}

        {project.roles_needed && project.roles_needed.length > 0 && (
          <div>
            <h2>Roles needed</h2>
            <div className="tag-list">
              {project.roles_needed.map((role) => (
                <span key={role} className="tag tag-amber">{role}</span>
              ))}
            </div>
          </div>
        )}

        {members.length > 0 && (
          <div>
            <h2>Team contributions</h2>
            <div className="grid-2" style={{ marginTop: 10 }}>
              {members.map((member, index) => (
                <div key={`${member.name}-${index}`} className="lead-mini-card">
                  <b>{member.name || 'Team member'}</b>
                  <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    {member.contribution || 'Contributor'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="hero-actions" style={{ paddingTop: 6 }}>
          {isSafeHttpUrl(project.demo_url) && (
            <a href={project.demo_url} target="_blank" rel="noreferrer" className="button button-primary">
              Live demo ↗
            </a>
          )}
          {isSafeHttpUrl(project.source_url) && (
            <a href={project.source_url} target="_blank" rel="noreferrer" className="button button-secondary">
              Source code ↗
            </a>
          )}
          {author && (
            <Link to={`/members/${author.slug}`} className="button button-ghost">
              View creator profile
            </Link>
          )}
        </div>
      </article>
    </section>
  )
}

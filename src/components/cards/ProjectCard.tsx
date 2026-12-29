import { Link } from 'react-router-dom'
import {
  getProjectStatusClass,
  getProjectStatusLabel,
  isSafeHttpUrl,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'

type ProjectCardProps = {
  project: PublicProject
  author?: PublicProfile
  showFullTeam?: boolean
}

export default function ProjectCard({ project, author, showFullTeam = false }: ProjectCardProps) {
  const members = (project.team_members ?? []).filter((m) => m.name || m.contribution)
  const visibleMembers = showFullTeam ? members : members.slice(0, 3)

  return (
    <article className="project-card">
      {isSafeHttpUrl(project.cover_image_url) && (
        <Link to={`/projects/${project.id}`} style={{ display: 'block', margin: '-4px 0 6px' }}>
          <img
            src={project.cover_image_url}
            alt={`${project.title} cover`}
            loading="lazy"
            style={{
              width: '100%',
              height: 168,
              objectFit: 'cover',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              display: 'block',
            }}
          />
        </Link>
      )}
      <div className="project-card-top">
        <span className={getProjectStatusClass(project.project_status)}>
          {getProjectStatusLabel(project.project_status)}
        </span>
        {project.roles_needed && project.roles_needed.length > 0 && (
          <span className="tag tag-amber">Seeking: {project.roles_needed[0]}</span>
        )}
      </div>

      <h3>
        <Link to={`/projects/${project.id}`}>{project.title}</Link>
      </h3>

      {project.description && <p className="project-card-desc">{project.description}</p>}

      {((project.topics && project.topics.length > 0) || (project.technologies && project.technologies.length > 0)) && (
        <div className="tag-list">
          {(project.topics ?? []).slice(0, 2).map((topic) => (
            <span key={`topic-${topic}`} className="tag tag-cyan">{topic}</span>
          ))}
          {(project.technologies ?? []).slice(0, 4).map((tech) => (
            <span key={`tech-${tech}`} className="tag">{tech}</span>
          ))}
        </div>
      )}

      {visibleMembers.length > 0 && (
        <div className="project-team-box">
          <b>Team contributions</b>
          {visibleMembers.map((member, index) => (
            <p key={`${project.id}-m-${index}`}>
              <strong>{member.name || 'Team member'}</strong>
              {member.contribution ? ` — ${member.contribution}` : ''}
            </p>
          ))}
          {!showFullTeam && members.length > 3 && (
            <p style={{ color: 'var(--text-muted)' }}>+{members.length - 3} more teammate{members.length - 3 === 1 ? '' : 's'}</p>
          )}
        </div>
      )}

      <div className="project-card-foot">
        {author ? (
          <Link to={`/members/${author.slug}`} className="project-author-link">
            by <strong style={{ color: 'var(--text-secondary)' }}>{author.display_name}</strong>
          </Link>
        ) : (
          <span className="text-muted">Community project</span>
        )}

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {isSafeHttpUrl(project.demo_url) && (
            <a href={project.demo_url} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12.5 }}>
              Demo
            </a>
          )}
          {isSafeHttpUrl(project.source_url) && (
            <a href={project.source_url} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12.5 }}>
              Code
            </a>
          )}
          <Link to={`/projects/${project.id}`} className="text-link" style={{ fontSize: 12.5 }}>
            Details →
          </Link>
        </div>
      </div>
    </article>
  )
}

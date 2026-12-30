import { getProjectStatusClass, getProjectStatusLabel, isSafeHttpUrl } from '../../lib/format'
import { splitCsv, type PortfolioDraft } from './types'

type LivePreviewProps = {
  draft: PortfolioDraft
}

export default function LivePreview({ draft }: LivePreviewProps) {
  const skills = splitCsv(draft.skills)
  const filledProjects = draft.projects.filter(
    (p) => p.title.trim() || p.description.trim() || p.teamMembers.some((m) => m.name.trim() || m.contribution.trim()),
  )
  const filledAchievements = draft.achievements.filter(
    (a) => a.title.trim() || a.description.trim(),
  )

  return (
    <aside className="builder-preview" aria-label="Live profile preview">
      <div className="builder-preview-top">
        <span>LIVE PREVIEW</span>
        <span>{draft.visibility.toUpperCase()}</span>
      </div>

      <div className="portfolio-sheet">
        <div className="portfolio-sheet-intro">
          <div className="avatar-circle">
            {isSafeHttpUrl(draft.avatarUrl) ? (
              <img src={draft.avatarUrl} alt={draft.name || 'Profile avatar'} />
            ) : (
              draft.name.trim() ? draft.name.trim().charAt(0).toUpperCase() : 'Y'
            )}
          </div>
          <h2>{draft.name || 'Your name'}</h2>
          <p className="portfolio-headline">{draft.headline || 'Your headline or focus area'}</p>
          <p className="portfolio-bio">
            {draft.bio || 'A short introduction about what you like to learn, build, and collaborate on.'}
          </p>
          {skills.length > 0 && (
            <div className="tag-list">
              {skills.map((skill, idx) => (
                <span key={`${skill}-${idx}`} className="tag">{skill}</span>
              ))}
            </div>
          )}
        </div>

        <div className="preview-divider" />

        <div style={{ display: 'grid', gap: 10 }}>
          <span className="eyebrow" style={{ margin: 0 }}>Projects ({filledProjects.length})</span>
          {filledProjects.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>Add a project title or summary to preview it here.</p>
          ) : filledProjects.map((project, idx) => (
            <div key={`prev-p-${idx}`} className="preview-list-item">
              {isSafeHttpUrl(project.coverImageUrl) && (
                <img
                  src={project.coverImageUrl}
                  alt={project.title ? `${project.title} cover` : 'Project cover preview'}
                  style={{
                    width: '100%',
                    height: 110,
                    objectFit: 'cover',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    marginBottom: 6,
                    display: 'block',
                  }}
                />
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <b>{project.title || `Project ${idx + 1}`}</b>
                <span className={getProjectStatusClass(project.projectStatus)} style={{ fontSize: 10.5 }}>
                  {getProjectStatusLabel(project.projectStatus)}
                </span>
              </div>
              <p>{project.description || 'Project summary and goals will show here.'}</p>
              {project.teamMembers.some((m) => m.name || m.contribution) && (
                <p style={{ color: 'var(--accent-amber)', fontSize: 11.5 }}>
                  Team: {project.teamMembers.filter((m) => m.name).map((m) => m.name).join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="preview-divider" />

        <div style={{ display: 'grid', gap: 10 }}>
          <span className="eyebrow eyebrow-amber" style={{ margin: 0 }}>Achievements ({filledAchievements.length})</span>
          {filledAchievements.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>Add a milestone to preview it here.</p>
          ) : filledAchievements.map((item, idx) => (
            <div key={`prev-a-${idx}`} className="preview-list-item">
              <b>{item.title || `Milestone ${idx + 1}`}</b>
              <p>{item.description || 'Details or context will appear here.'}</p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}

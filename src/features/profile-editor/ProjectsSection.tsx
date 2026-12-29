import { useState, type ChangeEvent } from 'react'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { isSafeHttpUrl } from '../../lib/format'
import { removePublicStorageUrl, uploadProjectImage } from '../../lib/storageApi'
import type { ProjectStatus } from '../../lib/types'
import type { ProjectDraft, TeamMemberDraft } from './types'

type ProjectsSectionProps = {
  projects: ProjectDraft[]
  userId?: string
  onAddProject: () => void
  onRemoveProject: (index: number) => void
  onUpdateProject: <K extends keyof ProjectDraft>(index: number, field: K, value: ProjectDraft[K]) => void
  onAddTeamMember: (projectIndex: number) => void
  onRemoveTeamMember: (projectIndex: number, memberIndex: number) => void
  onUpdateTeamMember: (projectIndex: number, memberIndex: number, field: keyof TeamMemberDraft, value: string) => void
}

export default function ProjectsSection({
  projects,
  userId,
  onAddProject,
  onRemoveProject,
  onUpdateProject,
  onAddTeamMember,
  onRemoveTeamMember,
  onUpdateTeamMember,
}: ProjectsSectionProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({})

  async function handleCoverSelect(index: number, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !userId) return

    const targetProject = projects[index]
    const previousUrl = targetProject?.coverImageUrl || ''
    const folderKey = targetProject?.id || 'drafts'
    setUploadingIndex(index)
    setUploadErrors((curr) => ({ ...curr, [index]: '' }))

    try {
      const publicUrl = await uploadProjectImage(userId, folderKey, file)
      onUpdateProject(index, 'coverImageUrl', publicUrl)
      if (previousUrl && previousUrl !== publicUrl) {
        void removePublicStorageUrl('project-media', previousUrl)
      }
    } catch (caught) {
      setUploadErrors((curr) => ({
        ...curr,
        [index]: getBackendErrorMessage(caught, 'Could not upload cover image.'),
      }))
    } finally {
      setUploadingIndex(null)
    }
  }

  function handleClearCover(index: number) {
    const previousUrl = projects[index]?.coverImageUrl || ''
    onUpdateProject(index, 'coverImageUrl', '')
    setUploadErrors((curr) => ({ ...curr, [index]: '' }))
    if (previousUrl) {
      void removePublicStorageUrl('project-media', previousUrl)
    }
  }

  return (
    <section className="form-section" id="builder-projects">
      <div className="form-section-title">
        <span>02</span>
        <div>
          <h2>Projects &amp; teams</h2>
          <p>Share what you built, add a cover screenshot, specify roles needed, and credit every teammate.</p>
        </div>
      </div>

      {projects.map((project, index) => (
        <div className="repeat-entry" key={`project-${index}`}>
          <div className="repeat-entry-heading">
            <span>PROJECT {String(index + 1).padStart(2, '0')}</span>
            {projects.length > 1 && (
              <button type="button" className="remove-btn" onClick={() => onRemoveProject(index)}>
                Remove
              </button>
            )}
          </div>

          <div className="form-grid-2">
            <label className="field-label">
              Project name
              <input
                className="field-input"
                maxLength={100}
                value={project.title}
                onChange={(e) => onUpdateProject(index, 'title', e.target.value)}
                placeholder="e.g. Smart campus energy monitor"
              />
            </label>
            <label className="field-label">
              Status
              <select
                className="field-select"
                value={project.projectStatus}
                onChange={(e) => onUpdateProject(index, 'projectStatus', e.target.value as ProjectStatus)}
              >
                <option value="idea">Idea</option>
                <option value="recruiting">Recruiting collaborators</option>
                <option value="building">In progress / Building</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>

          <div className="field-label">
            <span>Cover image (optional)</span>
            {isSafeHttpUrl(project.coverImageUrl) && (
              <img
                src={project.coverImageUrl}
                alt={project.title ? `${project.title} cover preview` : 'Project cover preview'}
                style={{
                  width: '100%',
                  maxHeight: 200,
                  objectFit: 'cover',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  marginBottom: 8,
                }}
              />
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {userId ? (
                <label className="button button-secondary button-sm" style={{ cursor: uploadingIndex === index ? 'wait' : 'pointer' }}>
                  {uploadingIndex === index ? 'Uploading…' : project.coverImageUrl ? 'Replace cover' : 'Upload cover (JPEG/PNG/WebP)'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    disabled={uploadingIndex === index}
                    onChange={(e) => { void handleCoverSelect(index, e) }}
                  />
                </label>
              ) : (
                <span className="text-secondary" style={{ fontSize: 13 }}>
                  Sign in to upload a cover image (up to 5 MB).
                </span>
              )}
              {project.coverImageUrl && (
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => handleClearCover(index)}
                >
                  Remove cover
                </button>
              )}
            </div>
            <span className="text-secondary" style={{ fontSize: 12 }}>
              Max 5 MB (JPEG, PNG, or WebP; compressed automatically). Landscape screenshots work best.
            </span>
            {uploadErrors[index] && (
              <p className="alert alert-error" role="alert" style={{ marginTop: 6 }}>{uploadErrors[index]}</p>
            )}
          </div>

          <label className="field-label">
            Description
            <textarea
              className="field-textarea"
              rows={3}
              maxLength={500}
              value={project.description}
              onChange={(e) => onUpdateProject(index, 'description', e.target.value)}
              placeholder="What problem does it solve and how does it work?"
            />
          </label>

          <label className="field-label">
            Your specific contribution
            <input
              className="field-input"
              maxLength={250}
              value={project.contribution}
              onChange={(e) => onUpdateProject(index, 'contribution', e.target.value)}
              placeholder="e.g. Built the API, sensor firmware, or UI design"
            />
          </label>

          <div className="form-grid-2">
            <label className="field-label">
              Technologies
              <input
                className="field-input"
                value={project.technologies}
                onChange={(e) => onUpdateProject(index, 'technologies', e.target.value)}
                placeholder="React, Supabase, ESP32"
              />
            </label>
            <label className="field-label">
              Topics
              <input
                className="field-input"
                value={project.topics}
                onChange={(e) => onUpdateProject(index, 'topics', e.target.value)}
                placeholder="Web Dev, Robotics & IoT"
              />
            </label>
          </div>

          {project.projectStatus === 'recruiting' && (
            <label className="field-label">
              Roles needed
              <input
                className="field-input"
                value={project.rolesNeeded}
                onChange={(e) => onUpdateProject(index, 'rolesNeeded', e.target.value)}
                placeholder="UI Designer, Backend Dev, ML Engineer"
              />
            </label>
          )}

          <div className="form-grid-2">
            <label className="field-label">
              Live demo URL
              <input
                className="field-input"
                type="url"
                value={project.demoUrl}
                onChange={(e) => onUpdateProject(index, 'demoUrl', e.target.value)}
                placeholder="https://…"
              />
            </label>
            <label className="field-label">
              Source code URL
              <input
                className="field-input"
                type="url"
                value={project.sourceUrl}
                onChange={(e) => onUpdateProject(index, 'sourceUrl', e.target.value)}
                placeholder="https://github.com/…"
              />
            </label>
          </div>

          <div className="team-editor">
            <h3>Team &amp; contributions</h3>
            <p className="team-editor-sub">Give fair credit to everyone who helped build this project (up to 20 members).</p>
            {project.teamMembers.map((member, memberIndex) => (
              <div className="team-member-entry" key={`project-${index}-member-${memberIndex}`}>
                <div className="repeat-entry-heading">
                  <span>MEMBER {String(memberIndex + 1).padStart(2, '0')}</span>
                  <button type="button" className="remove-btn" onClick={() => onRemoveTeamMember(index, memberIndex)}>
                    Remove
                  </button>
                </div>
                <label className="field-label">
                  Member name
                  <input
                    className="field-input"
                    maxLength={70}
                    value={member.name}
                    onChange={(e) => onUpdateTeamMember(index, memberIndex, 'name', e.target.value)}
                    placeholder="e.g. Sam Lee"
                  />
                </label>
                <label className="field-label">
                  Contribution
                  <textarea
                    className="field-textarea"
                    rows={2}
                    maxLength={250}
                    value={member.contribution}
                    onChange={(e) => onUpdateTeamMember(index, memberIndex, 'contribution', e.target.value)}
                    placeholder="What did this teammate work on?"
                  />
                </label>
              </div>
            ))}
            {project.teamMembers.length < 20 && (
              <button type="button" className="add-entry" onClick={() => onAddTeamMember(index)}>
                + Add team member
              </button>
            )}
          </div>
        </div>
      ))}

      <button type="button" className="add-entry" onClick={onAddProject}>
        + Add another project
      </button>
    </section>
  )
}

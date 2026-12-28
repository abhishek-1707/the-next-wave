import type { ProjectStatus } from '../../lib/types'
import type { ProjectDraft, TeamMemberDraft } from './types'

type ProjectsSectionProps = {
  projects: ProjectDraft[]
  onAddProject: () => void
  onRemoveProject: (index: number) => void
  onUpdateProject: <K extends keyof ProjectDraft>(index: number, field: K, value: ProjectDraft[K]) => void
  onAddTeamMember: (projectIndex: number) => void
  onRemoveTeamMember: (projectIndex: number, memberIndex: number) => void
  onUpdateTeamMember: (projectIndex: number, memberIndex: number, field: keyof TeamMemberDraft, value: string) => void
}

export default function ProjectsSection({
  projects,
  onAddProject,
  onRemoveProject,
  onUpdateProject,
  onAddTeamMember,
  onRemoveTeamMember,
  onUpdateTeamMember,
}: ProjectsSectionProps) {
  return (
    <section className="form-section" id="builder-projects">
      <div className="form-section-title">
        <span>02</span>
        <div>
          <h2>Projects &amp; teams</h2>
          <p>Share what you built, what roles you need, and credit every teammate.</p>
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

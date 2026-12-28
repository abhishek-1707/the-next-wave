import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { getBackendErrorMessage } from './lib/errorMessage'
import {
  getProjectStatusClass,
  getProjectStatusLabel,
  isMissingColumnError,
  type ProfileVisibility,
  type ProjectStatus,
} from './lib/communityApi'
import { COMMUNITY_TOPICS } from './data/communityContent'

type TeamMemberDraft = { name: string; contribution: string }

type ProjectDraft = {
  id?: string
  title: string
  description: string
  contribution: string
  technologies: string
  demoUrl: string
  sourceUrl: string
  projectStatus: ProjectStatus
  rolesNeeded: string
  topics: string
  teamMembers: TeamMemberDraft[]
}

type AchievementDraft = {
  id?: string
  title: string
  description: string
  occurredOn: string
  evidenceUrl: string
}

type PortfolioDraft = {
  name: string
  headline: string
  bio: string
  skills: string
  memberRole: string
  interests: string
  visibility: ProfileVisibility
  github: string
  linkedin: string
  website: string
  projects: ProjectDraft[]
  achievements: AchievementDraft[]
}

const emptyProject = (): ProjectDraft => ({
  title: '',
  description: '',
  contribution: '',
  technologies: '',
  demoUrl: '',
  sourceUrl: '',
  projectStatus: 'completed',
  rolesNeeded: '',
  topics: '',
  teamMembers: [],
})

const emptyAchievement = (): AchievementDraft => ({
  title: '',
  description: '',
  occurredOn: '',
  evidenceUrl: '',
})

const emptyDraft: PortfolioDraft = {
  name: '',
  headline: '',
  bio: '',
  skills: '',
  memberRole: 'builder',
  interests: '',
  visibility: 'public',
  github: '',
  linkedin: '',
  website: '',
  projects: [emptyProject()],
  achievements: [emptyAchievement()],
}

const storageKey = 'nextwave_portfolio_draft_v1'

function splitCsv(value: string): string[] {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

function readSavedDraft(): PortfolioDraft {
  try {
    const stored = localStorage.getItem(storageKey)
    if (!stored) return emptyDraft
    const parsed = JSON.parse(stored) as Partial<PortfolioDraft>
    return {
      ...emptyDraft,
      ...parsed,
      projects: (Array.isArray(parsed.projects) && parsed.projects.length ? parsed.projects : [emptyProject()]).map(
        (project) => ({
          ...emptyProject(),
          ...project,
          teamMembers: Array.isArray(project.teamMembers) ? project.teamMembers : [],
        }),
      ),
      achievements: (Array.isArray(parsed.achievements) && parsed.achievements.length
        ? parsed.achievements
        : [emptyAchievement()]
      ).map((achievement) => ({
        ...emptyAchievement(),
        ...achievement,
      })),
    }
  } catch {
    return emptyDraft
  }
}

export default function PortfolioBuilder({ user }: { user: User | null }) {
  const location = useLocation()
  const [draft, setDraft] = useState<PortfolioDraft>(readSavedDraft)
  const [saved, setSaved] = useState(false)
  const [onlineStatus, setOnlineStatus] = useState('')
  const [onlineError, setOnlineError] = useState('')
  const [profileSlug, setProfileSlug] = useState('')
  const [isLoadingOnline, setIsLoadingOnline] = useState(false)
  const [isSavingOnline, setIsSavingOnline] = useState(false)

  useEffect(() => {
    if (!location.hash) return
    const targetId = location.hash === '#projects'
      ? 'builder-projects'
      : location.hash === '#achievements'
        ? 'builder-achievements'
        : ''
    if (targetId) {
      window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }, [location.hash])

  useEffect(() => {
    if (!user || !supabase) return
    const client = supabase
    const userId = user.id
    let active = true
    setIsLoadingOnline(true)
    setOnlineError('')
    setOnlineStatus('Checking your saved community profile…')

    async function loadPortfolio() {
      try {
        let profileRow: Record<string, unknown> | null = null
        const extendedProfile = await client
          .from('profiles')
          .select('slug, display_name, headline, bio, skills, member_role, interests, visibility, external_links, status')
          .eq('id', userId)
          .maybeSingle()

        if (!active) return
        if (!extendedProfile.error) {
          profileRow = extendedProfile.data as Record<string, unknown> | null
        } else if (isMissingColumnError(extendedProfile.error)) {
          const baseProfile = await client
            .from('profiles')
            .select('slug, display_name, headline, bio, skills, status')
            .eq('id', userId)
            .maybeSingle()
          if (!active) return
          if (baseProfile.error) throw baseProfile.error
          profileRow = baseProfile.data as Record<string, unknown> | null
        } else {
          throw extendedProfile.error
        }

        if (!profileRow) {
          setOnlineStatus('No published profile yet. Your local draft is ready to publish.')
          return
        }

        setProfileSlug(typeof profileRow.slug === 'string' ? profileRow.slug : '')

        let projectRows: Record<string, unknown>[] = []
        const extendedProjects = await client
          .from('projects')
          .select('id, title, description, contribution, technologies, demo_url, source_url, team_members, project_status, roles_needed, topics, sort_order')
          .eq('user_id', userId)
          .order('sort_order')

        if (!active) return
        if (!extendedProjects.error) {
          projectRows = (extendedProjects.data ?? []) as Record<string, unknown>[]
        } else if (isMissingColumnError(extendedProjects.error)) {
          const baseProjects = await client
            .from('projects')
            .select('id, title, description, contribution, technologies, demo_url, source_url, team_members, sort_order')
            .eq('user_id', userId)
            .order('sort_order')
          if (!active) return
          if (baseProjects.error) throw baseProjects.error
          projectRows = (baseProjects.data ?? []) as Record<string, unknown>[]
        } else {
          throw extendedProjects.error
        }

        const achievementResult = await client
          .from('achievements')
          .select('id, title, details, occurred_on, evidence_url, sort_order')
          .eq('user_id', userId)
          .order('sort_order')

        if (!active) return
        if (achievementResult.error) throw achievementResult.error

        const links = (profileRow.external_links && typeof profileRow.external_links === 'object')
          ? (profileRow.external_links as Record<string, unknown>)
          : {}

        const projects: ProjectDraft[] = projectRows.map((p) => ({
          id: String(p.id),
          title: String(p.title ?? ''),
          description: String(p.description ?? ''),
          contribution: typeof p.contribution === 'string' ? p.contribution : '',
          technologies: Array.isArray(p.technologies) ? p.technologies.join(', ') : '',
          demoUrl: typeof p.demo_url === 'string' ? p.demo_url : '',
          sourceUrl: typeof p.source_url === 'string' ? p.source_url : '',
          projectStatus: (p.project_status === 'idea' || p.project_status === 'recruiting' || p.project_status === 'building' || p.project_status === 'completed')
            ? p.project_status
            : 'completed',
          rolesNeeded: Array.isArray(p.roles_needed) ? p.roles_needed.join(', ') : '',
          topics: Array.isArray(p.topics) ? p.topics.join(', ') : '',
          teamMembers: Array.isArray(p.team_members) ? (p.team_members as TeamMemberDraft[]) : [],
        }))

        const achievements: AchievementDraft[] = (achievementResult.data ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          description: a.details,
          occurredOn: a.occurred_on ?? '',
          evidenceUrl: a.evidence_url ?? '',
        }))

        setDraft({
          name: String(profileRow.display_name ?? ''),
          headline: String(profileRow.headline ?? ''),
          bio: String(profileRow.bio ?? ''),
          skills: Array.isArray(profileRow.skills) ? profileRow.skills.join(', ') : '',
          memberRole: typeof profileRow.member_role === 'string' ? profileRow.member_role : 'builder',
          interests: Array.isArray(profileRow.interests) ? profileRow.interests.join(', ') : '',
          visibility: (profileRow.visibility === 'public' || profileRow.visibility === 'members' || profileRow.visibility === 'private')
            ? profileRow.visibility
            : 'public',
          github: typeof links.github === 'string' ? links.github : '',
          linkedin: typeof links.linkedin === 'string' ? links.linkedin : '',
          website: typeof links.website === 'string' ? links.website : '',
          projects: projects.length ? projects : [emptyProject()],
          achievements: achievements.length ? achievements : [emptyAchievement()],
        })

        setOnlineStatus(
          profileRow.status === 'approved'
            ? 'Your profile is live in the community. Publish again after making edits.'
            : 'Your draft profile is loaded. Click Publish to make it visible.',
        )
      } catch (caught) {
        if (!active) return
        setOnlineError(getBackendErrorMessage(caught, 'Could not load your account profile.'))
        setOnlineStatus('')
      } finally {
        if (active) setIsLoadingOnline(false)
      }
    }

    void loadPortfolio()
    return () => { active = false }
  }, [user?.id])

  function updateField<K extends keyof PortfolioDraft>(field: K, value: PortfolioDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }))
    setSaved(false)
  }

  function updateProject<K extends keyof ProjectDraft>(index: number, field: K, value: ProjectDraft[K]) {
    setDraft((current) => ({
      ...current,
      projects: current.projects.map((project, i) => (i === index ? { ...project, [field]: value } : project)),
    }))
    setSaved(false)
  }

  function updateTeamMember(projectIndex: number, memberIndex: number, field: keyof TeamMemberDraft, value: string) {
    setDraft((current) => ({
      ...current,
      projects: current.projects.map((project, i) =>
        i === projectIndex
          ? {
              ...project,
              teamMembers: project.teamMembers.map((member, m) =>
                m === memberIndex ? { ...member, [field]: value } : member,
              ),
            }
          : project,
      ),
    }))
    setSaved(false)
  }

  function addTeamMember(projectIndex: number) {
    setDraft((current) => ({
      ...current,
      projects: current.projects.map((project, i) =>
        i === projectIndex
          ? { ...project, teamMembers: [...project.teamMembers, { name: '', contribution: '' }] }
          : project,
      ),
    }))
    setSaved(false)
  }

  function removeTeamMember(projectIndex: number, memberIndex: number) {
    setDraft((current) => ({
      ...current,
      projects: current.projects.map((project, i) =>
        i === projectIndex
          ? { ...project, teamMembers: project.teamMembers.filter((_, m) => m !== memberIndex) }
          : project,
      ),
    }))
    setSaved(false)
  }

  function updateAchievement<K extends keyof AchievementDraft>(index: number, field: K, value: AchievementDraft[K]) {
    setDraft((current) => ({
      ...current,
      achievements: current.achievements.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
    setSaved(false)
  }

  function saveDraftOnDevice() {
    localStorage.setItem(storageKey, JSON.stringify(draft))
    setSaved(true)
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveDraftOnDevice()
  }

  async function publishOnline() {
    if (!supabase || !user) return
    if (!draft.name.trim()) {
      setOnlineError('Add your name before publishing.')
      return
    }

    const activeProjects = draft.projects.filter((project) => project.title.trim())
    if (activeProjects.some((p) => p.teamMembers.filter((m) => m.name.trim() || m.contribution.trim()).length > 20)) {
      setOnlineError('Each project can have up to 20 team members.')
      return
    }
    if (activeProjects.some((p) => p.teamMembers.some((m) => m.contribution.trim() && !m.name.trim()))) {
      setOnlineError('Add a name for each team member who has a contribution.')
      return
    }

    setIsSavingOnline(true)
    setOnlineError('')
    setOnlineStatus('Publishing your profile, projects, and milestones…')

    try {
      const [{ data: oldProjects, error: oldProjErr }, { data: oldAchievements, error: oldAchErr }] = await Promise.all([
        supabase.from('projects').select('id').eq('user_id', user.id),
        supabase.from('achievements').select('id').eq('user_id', user.id),
      ])
      if (oldProjErr) throw oldProjErr
      if (oldAchErr) throw oldAchErr

      const slugBase =
        draft.name
          .trim()
          .toLowerCase()
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'member'
      const computedSlug = `${slugBase}-${user.id.slice(0, 8)}`

      const baseProfilePayload = {
        id: user.id,
        slug: computedSlug,
        display_name: draft.name.trim(),
        headline: draft.headline.trim(),
        bio: draft.bio.trim(),
        skills: splitCsv(draft.skills),
        status: 'approved' as const,
      }

      const extendedProfilePayload = {
        ...baseProfilePayload,
        member_role: draft.memberRole.trim() || 'builder',
        interests: splitCsv(draft.interests),
        visibility: draft.visibility,
        external_links: {
          ...(draft.github.trim() ? { github: draft.github.trim() } : {}),
          ...(draft.linkedin.trim() ? { linkedin: draft.linkedin.trim() } : {}),
          ...(draft.website.trim() ? { website: draft.website.trim() } : {}),
        },
      }

      // Never send verification_level from client code (protected by DB trigger).
      let profileUpsert = await supabase.from('profiles').upsert(extendedProfilePayload)
      if (profileUpsert.error && isMissingColumnError(profileUpsert.error)) {
        profileUpsert = await supabase.from('profiles').upsert(baseProfilePayload)
      }
      if (profileUpsert.error) throw profileUpsert.error

      const projectIndexById = new Map<string, number>()
      const baseProjectRows = draft.projects
        .map((project, index) => ({ project, index }))
        .filter(({ project }) => project.title.trim())
        .map(({ project, index }) => {
          const id = project.id ?? crypto.randomUUID()
          projectIndexById.set(id, index)
          return {
            id,
            user_id: user.id,
            title: project.title.trim(),
            description: project.description.trim(),
            contribution: project.contribution.trim(),
            technologies: splitCsv(project.technologies),
            demo_url: project.demoUrl.trim() || null,
            source_url: project.sourceUrl.trim() || null,
            team_members: project.teamMembers
              .map((m) => ({ name: m.name.trim(), contribution: m.contribution.trim() }))
              .filter((m) => m.name),
            sort_order: index,
            status: 'approved' as const,
          }
        })

      const extendedProjectRows = baseProjectRows.map((row) => {
        const idx = projectIndexById.get(row.id) ?? 0
        const src = draft.projects[idx]
        return {
          ...row,
          project_status: src.projectStatus,
          roles_needed: splitCsv(src.rolesNeeded),
          topics: splitCsv(src.topics),
        }
      })

      if (extendedProjectRows.length) {
        let projectUpsert = await supabase.from('projects').upsert(extendedProjectRows)
        if (projectUpsert.error && isMissingColumnError(projectUpsert.error)) {
          projectUpsert = await supabase.from('projects').upsert(baseProjectRows)
        }
        if (projectUpsert.error) throw projectUpsert.error
      }

      const achievementIndexById = new Map<string, number>()
      const achievementRows = draft.achievements
        .map((achievement, index) => ({ achievement, index }))
        .filter(({ achievement }) => achievement.title.trim())
        .map(({ achievement, index }) => {
          const id = achievement.id ?? crypto.randomUUID()
          achievementIndexById.set(id, index)
          return {
            id,
            user_id: user.id,
            title: achievement.title.trim(),
            details: achievement.description.trim(),
            occurred_on: achievement.occurredOn.trim() || null,
            evidence_url: achievement.evidenceUrl.trim() || null,
            sort_order: index,
            status: 'approved' as const,
          }
        })

      if (achievementRows.length) {
        const { error: achErr } = await supabase.from('achievements').upsert(achievementRows)
        if (achErr) throw achErr
      }

      const keptProjectIds = baseProjectRows.map((p) => p.id)
      const removedProjectIds = (oldProjects ?? []).map((p) => p.id).filter((id) => !keptProjectIds.includes(id))
      if (removedProjectIds.length) {
        const { error } = await supabase.from('projects').delete().eq('user_id', user.id).in('id', removedProjectIds)
        if (error) throw error
      }

      const keptAchievementIds = achievementRows.map((a) => a.id)
      const removedAchievementIds = (oldAchievements ?? []).map((a) => a.id).filter((id) => !keptAchievementIds.includes(id))
      if (removedAchievementIds.length) {
        const { error } = await supabase.from('achievements').delete().eq('user_id', user.id).in('id', removedAchievementIds)
        if (error) throw error
      }

      const updatedDraft: PortfolioDraft = {
        ...draft,
        projects: draft.projects.map((p, idx) => {
          const id = [...projectIndexById].find(([, rowIdx]) => rowIdx === idx)?.[0]
          return id ? { ...p, id } : p
        }),
        achievements: draft.achievements.map((a, idx) => {
          const id = [...achievementIndexById].find(([, rowIdx]) => rowIdx === idx)?.[0]
          return id ? { ...a, id } : a
        }),
      }
      setDraft(updatedDraft)
      localStorage.setItem(storageKey, JSON.stringify(updatedDraft))
      setSaved(true)

      setProfileSlug(computedSlug)
      setOnlineStatus('Published! Your profile, projects, and achievements are now updated.')
    } catch (caught) {
      setOnlineError(getBackendErrorMessage(caught, 'Could not publish right now. Please try again.'))
      setOnlineStatus('')
    } finally {
      setIsSavingOnline(false)
    }
  }

  const skills = splitCsv(draft.skills)

  return (
    <section className="page-shell wrap">
      <div className="page-top-bar">
        <div className="page-intro">
          <p className="eyebrow">Member profile &amp; proof of work</p>
          <h1>Build your Next Wave presence.</h1>
          <p>Share your story, credit teammates on real builds, and keep track of your milestones. Save drafts locally anytime or publish to the community directory when signed in.</p>
        </div>
        {profileSlug && (
          <Link to={`/members/${profileSlug}`} className="button button-secondary button-sm">
            View public profile ↗
          </Link>
        )}
      </div>

      <div className="builder-layout">
        <form className="builder-form" onSubmit={handleFormSubmit}>
          {/* 01 About */}
          <section className="form-section">
            <div className="form-section-title">
              <span>01</span>
              <div>
                <h2>About you</h2>
                <p>Introduce yourself to peers, collaborators, and mentors.</p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field-label">
                <span className="field-label-row">
                  <span>Your name</span>
                  <span className="field-hint">Required</span>
                </span>
                <input
                  className="field-input"
                  required
                  maxLength={70}
                  value={draft.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Alex Morgan"
                />
              </label>

              <label className="field-label">
                Primary role
                <select
                  className="field-select"
                  value={draft.memberRole}
                  onChange={(e) => updateField('memberRole', e.target.value)}
                >
                  <option value="learner">Learner</option>
                  <option value="builder">Builder / Developer</option>
                  <option value="designer">Designer</option>
                  <option value="hardware">Hardware / Robotics</option>
                  <option value="founder">Founder / Entrepreneur</option>
                  <option value="mentor">Mentor</option>
                </select>
              </label>
            </div>

            <label className="field-label">
              Headline
              <input
                className="field-input"
                maxLength={100}
                value={draft.headline}
                onChange={(e) => updateField('headline', e.target.value)}
                placeholder="e.g. Full-stack builder exploring AI & embedded systems"
              />
            </label>

            <label className="field-label">
              <span className="field-label-row">
                <span>Short bio</span>
                <span className="field-hint">{draft.bio.length}/500</span>
              </span>
              <textarea
                className="field-textarea"
                rows={4}
                maxLength={500}
                value={draft.bio}
                onChange={(e) => updateField('bio', e.target.value)}
                placeholder="What are you learning, building, or excited to collaborate on?"
              />
            </label>

            <div className="form-grid-2">
              <label className="field-label">
                <span className="field-label-row">
                  <span>Skills</span>
                  <span className="field-hint">Comma-separated</span>
                </span>
                <input
                  className="field-input"
                  maxLength={180}
                  value={draft.skills}
                  onChange={(e) => updateField('skills', e.target.value)}
                  placeholder="React, Python, Figma, Arduino"
                />
              </label>

              <label className="field-label">
                <span className="field-label-row">
                  <span>Interests / topics</span>
                  <span className="field-hint">Comma-separated</span>
                </span>
                <input
                  className="field-input"
                  maxLength={180}
                  value={draft.interests}
                  onChange={(e) => updateField('interests', e.target.value)}
                  placeholder={COMMUNITY_TOPICS.slice(0, 3).map((t) => t.name).join(', ')}
                />
              </label>
            </div>

            <div className="form-grid-2">
              <label className="field-label">
                Profile visibility
                <select
                  className="field-select"
                  value={draft.visibility}
                  onChange={(e) => updateField('visibility', e.target.value as ProfileVisibility)}
                >
                  <option value="public">Public (anyone can view)</option>
                  <option value="members">Members only (signed-in users)</option>
                  <option value="private">Private (only you)</option>
                </select>
              </label>

              <label className="field-label">
                GitHub URL
                <input
                  className="field-input"
                  type="url"
                  value={draft.github}
                  onChange={(e) => updateField('github', e.target.value)}
                  placeholder="https://github.com/username"
                />
              </label>
            </div>

            <div className="form-grid-2">
              <label className="field-label">
                LinkedIn URL
                <input
                  className="field-input"
                  type="url"
                  value={draft.linkedin}
                  onChange={(e) => updateField('linkedin', e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                />
              </label>
              <label className="field-label">
                Personal website
                <input
                  className="field-input"
                  type="url"
                  value={draft.website}
                  onChange={(e) => updateField('website', e.target.value)}
                  placeholder="https://yoursite.com"
                />
              </label>
            </div>
          </section>

          {/* 02 Projects */}
          <section className="form-section" id="builder-projects">
            <div className="form-section-title">
              <span>02</span>
              <div>
                <h2>Projects &amp; teams</h2>
                <p>Share what you built, what roles you need, and credit every teammate.</p>
              </div>
            </div>

            {draft.projects.map((project, index) => (
              <div className="repeat-entry" key={`project-${index}`}>
                <div className="repeat-entry-heading">
                  <span>PROJECT {String(index + 1).padStart(2, '0')}</span>
                  {draft.projects.length > 1 && (
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => {
                        setDraft((curr) => ({ ...curr, projects: curr.projects.filter((_, i) => i !== index) }))
                        setSaved(false)
                      }}
                    >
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
                      onChange={(e) => updateProject(index, 'title', e.target.value)}
                      placeholder="e.g. Smart campus energy monitor"
                    />
                  </label>
                  <label className="field-label">
                    Status
                    <select
                      className="field-select"
                      value={project.projectStatus}
                      onChange={(e) => updateProject(index, 'projectStatus', e.target.value as ProjectStatus)}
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
                    onChange={(e) => updateProject(index, 'description', e.target.value)}
                    placeholder="What problem does it solve and how does it work?"
                  />
                </label>

                <label className="field-label">
                  Your specific contribution
                  <input
                    className="field-input"
                    maxLength={250}
                    value={project.contribution}
                    onChange={(e) => updateProject(index, 'contribution', e.target.value)}
                    placeholder="e.g. Built the API, sensor firmware, or UI design"
                  />
                </label>

                <div className="form-grid-2">
                  <label className="field-label">
                    Technologies
                    <input
                      className="field-input"
                      value={project.technologies}
                      onChange={(e) => updateProject(index, 'technologies', e.target.value)}
                      placeholder="React, Supabase, ESP32"
                    />
                  </label>
                  <label className="field-label">
                    Topics
                    <input
                      className="field-input"
                      value={project.topics}
                      onChange={(e) => updateProject(index, 'topics', e.target.value)}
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
                      onChange={(e) => updateProject(index, 'rolesNeeded', e.target.value)}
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
                      onChange={(e) => updateProject(index, 'demoUrl', e.target.value)}
                      placeholder="https://…"
                    />
                  </label>
                  <label className="field-label">
                    Source code URL
                    <input
                      className="field-input"
                      type="url"
                      value={project.sourceUrl}
                      onChange={(e) => updateProject(index, 'sourceUrl', e.target.value)}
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
                        <button type="button" className="remove-btn" onClick={() => removeTeamMember(index, memberIndex)}>
                          Remove
                        </button>
                      </div>
                      <label className="field-label">
                        Member name
                        <input
                          className="field-input"
                          maxLength={70}
                          value={member.name}
                          onChange={(e) => updateTeamMember(index, memberIndex, 'name', e.target.value)}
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
                          onChange={(e) => updateTeamMember(index, memberIndex, 'contribution', e.target.value)}
                          placeholder="What did this teammate work on?"
                        />
                      </label>
                    </div>
                  ))}
                  {project.teamMembers.length < 20 && (
                    <button type="button" className="add-entry" onClick={() => addTeamMember(index)}>
                      + Add team member
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              className="add-entry"
              onClick={() => {
                setDraft((curr) => ({ ...curr, projects: [...curr.projects, emptyProject()] }))
                setSaved(false)
              }}
            >
              + Add another project
            </button>
          </section>

          {/* 03 Achievements */}
          <section className="form-section" id="builder-achievements">
            <div className="form-section-title">
              <span>03</span>
              <div>
                <h2>Achievements &amp; milestones</h2>
                <p>Awards, certificates, hackathon finishes, or learning milestones with optional proof links.</p>
              </div>
            </div>

            {draft.achievements.map((item, index) => (
              <div className="repeat-entry" key={`achievement-${index}`}>
                <div className="repeat-entry-heading">
                  <span>MILESTONE {String(index + 1).padStart(2, '0')}</span>
                  {draft.achievements.length > 1 && (
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => {
                        setDraft((curr) => ({ ...curr, achievements: curr.achievements.filter((_, i) => i !== index) }))
                        setSaved(false)
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <label className="field-label">
                  Title
                  <input
                    className="field-input"
                    maxLength={120}
                    value={item.title}
                    onChange={(e) => updateAchievement(index, 'title', e.target.value)}
                    placeholder="e.g. Finalist at Smart India Hackathon"
                  />
                </label>

                <label className="field-label">
                  Details
                  <textarea
                    className="field-textarea"
                    rows={2}
                    maxLength={350}
                    value={item.description}
                    onChange={(e) => updateAchievement(index, 'description', e.target.value)}
                    placeholder="Context, team result, or what you learned."
                  />
                </label>

                <div className="form-grid-2">
                  <label className="field-label">
                    Date
                    <input
                      className="field-input"
                      type="date"
                      value={item.occurredOn}
                      onChange={(e) => updateAchievement(index, 'occurredOn', e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    Evidence URL (optional)
                    <input
                      className="field-input"
                      type="url"
                      value={item.evidenceUrl}
                      onChange={(e) => updateAchievement(index, 'evidenceUrl', e.target.value)}
                      placeholder="https://certificate-or-link…"
                    />
                  </label>
                </div>
              </div>
            ))}

            <button
              type="button"
              className="add-entry"
              onClick={() => {
                setDraft((curr) => ({ ...curr, achievements: [...curr.achievements, emptyAchievement()] }))
                setSaved(false)
              }}
            >
              + Add another milestone
            </button>
          </section>

          {/* Actions */}
          <div className="builder-actions-bar">
            <div className="builder-actions-row">
              <button className="button button-secondary" type="submit">
                Save local draft
              </button>
              {user ? (
                <button
                  className="button button-primary"
                  type="button"
                  disabled={isLoadingOnline || isSavingOnline}
                  onClick={() => { void publishOnline() }}
                >
                  {isLoadingOnline ? 'Loading account…' : isSavingOnline ? 'Publishing…' : 'Publish to community →'}
                </button>
              ) : (
                <Link to="/signin" className="button button-primary" onClick={saveDraftOnDevice}>
                  Sign in to publish →
                </Link>
              )}
            </div>

            {saved && <p className="alert alert-info" role="status">Draft saved on this device.</p>}
            {onlineStatus && <p className="alert alert-success" role="status">{onlineStatus}</p>}
            {onlineError && <p className="alert alert-error" role="alert">{onlineError}</p>}
          </div>
        </form>

        {/* Live Preview */}
        <aside className="builder-preview" aria-label="Live profile preview">
          <div className="builder-preview-top">
            <span>LIVE PREVIEW</span>
            <span>{draft.visibility.toUpperCase()}</span>
          </div>

          <div className="portfolio-sheet">
            <div className="portfolio-sheet-intro">
              <div className="avatar-circle">
                {draft.name.trim() ? draft.name.trim().charAt(0).toUpperCase() : 'Y'}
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
              <span className="eyebrow" style={{ margin: 0 }}>Projects ({draft.projects.length})</span>
              {draft.projects.map((project, idx) => (
                <div key={`prev-p-${idx}`} className="preview-list-item">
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
              <span className="eyebrow eyebrow-amber" style={{ margin: 0 }}>Achievements ({draft.achievements.length})</span>
              {draft.achievements.map((item, idx) => (
                <div key={`prev-a-${idx}`} className="preview-list-item">
                  <b>{item.title || `Milestone ${idx + 1}`}</b>
                  <p>{item.description || 'Details or context will appear here.'}</p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import PageHeader from '../../components/ui/PageHeader'
import Tabs from '../../components/ui/Tabs'
import { supabase } from '../../lib/supabase'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import AboutSection from './AboutSection'
import ProjectsSection from './ProjectsSection'
import AchievementsSection from './AchievementsSection'
import LivePreview from './LivePreview'
import { loadMemberProfile, publishMemberProfile } from './profileSync'
import {
  emptyAchievement,
  emptyProject,
  readSavedDraft,
  writeSavedDraft,
  type AchievementDraft,
  type PortfolioDraft,
  type ProjectDraft,
  type TeamMemberDraft,
} from './types'

export default function PortfolioBuilder({ user }: { user: User | null }) {
  const location = useLocation()
  const [draft, setDraft] = useState<PortfolioDraft>(readSavedDraft)
  const [saved, setSaved] = useState(false)
  const [onlineStatus, setOnlineStatus] = useState('')
  const [onlineError, setOnlineError] = useState('')
  const [profileSlug, setProfileSlug] = useState('')
  const [isLoadingOnline, setIsLoadingOnline] = useState(false)
  const [isSavingOnline, setIsSavingOnline] = useState(false)
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit')

  useEffect(() => {
    const targetId =
      location.hash === '#projects'
        ? 'builder-projects'
        : location.hash === '#achievements'
          ? 'builder-achievements'
          : ''
    if (!targetId) return
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  const userId = user?.id

  useEffect(() => {
    if (!userId || !supabase) {
      setProfileSlug('')
      setOnlineStatus('')
      setOnlineError('')
      setDraft(readSavedDraft())
      return
    }
    const client = supabase
    let active = true
    setIsLoadingOnline(true)
    setOnlineError('')
    setOnlineStatus('Checking your saved community profile…')

    loadMemberProfile(client, userId)
      .then((loaded) => {
        if (!active) return
        if (!loaded) {
          setOnlineStatus('No published profile yet. Your local draft is ready to publish.')
          return
        }
        setProfileSlug(loaded.slug)
        setDraft(loaded.draft)
        setOnlineStatus(loaded.statusMessage)
      })
      .catch((caught) => {
        if (!active) return
        setOnlineError(getBackendErrorMessage(caught, 'Could not load your account profile.'))
        setOnlineStatus('')
      })
      .finally(() => {
        if (active) setIsLoadingOnline(false)
      })

    return () => { active = false }
  }, [userId])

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

  function updateAchievement<K extends keyof AchievementDraft>(index: number, field: K, value: AchievementDraft[K]) {
    setDraft((current) => ({
      ...current,
      achievements: current.achievements.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }))
    setSaved(false)
  }

  function saveLocalDraft() {
    writeSavedDraft(draft)
    setSaved(true)
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveLocalDraft()
  }

  async function handlePublish() {
    if (!supabase || !user) return
    if (!draft.name.trim()) {
      setOnlineError('Add your name before publishing.')
      return
    }
    const activeProjects = draft.projects.filter((p) => p.title.trim())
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
      const { updatedDraft, slug } = await publishMemberProfile(supabase, user.id, draft)
      setDraft(updatedDraft)
      writeSavedDraft(updatedDraft)
      setSaved(true)
      setProfileSlug(slug)
      setOnlineStatus('Published! Your profile, projects, and achievements are now updated.')
    } catch (caught) {
      setOnlineError(getBackendErrorMessage(caught, 'Could not publish right now. Please try again.'))
      setOnlineStatus('')
    } finally {
      setIsSavingOnline(false)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Member profile & proof of work"
        title="Build your Next Wave presence."
        description="Share your story, credit teammates on real builds, and keep track of your milestones. Save drafts locally anytime or publish to the community directory when signed in."
        tone="cyan"
        stats={[
          { value: draft.projects.filter((p) => p.title.trim()).length, label: 'Projects' },
          { value: draft.achievements.filter((a) => a.title.trim()).length, label: 'Milestones' },
          { value: profileSlug ? 'Published' : 'Draft', label: 'Status' },
        ]}
        actions={profileSlug ? (
          <Link to={`/members/${profileSlug}`} className="button button-secondary button-sm">
            View public profile ↗
          </Link>
        ) : undefined}
      />

      <div className="builder-mobile-toggle">
        <Tabs
          ariaLabel="Editor view"
          value={mobilePane}
          onChange={setMobilePane}
          items={[
            { value: 'edit', label: 'Edit profile' },
            { value: 'preview', label: 'Live preview' },
          ]}
        />
      </div>

      <div className={`builder-layout builder-pane-${mobilePane}`}>
        <form className="builder-form" onSubmit={handleFormSubmit}>
          <AboutSection draft={draft} userId={user?.id} onChange={updateField} />

          <ProjectsSection
            projects={draft.projects}
            userId={user?.id}
            onAddProject={() => {
              setDraft((curr) => ({ ...curr, projects: [...curr.projects, emptyProject()] }))
              setSaved(false)
            }}
            onRemoveProject={(index) => {
              setDraft((curr) => ({ ...curr, projects: curr.projects.filter((_, i) => i !== index) }))
              setSaved(false)
            }}
            onUpdateProject={updateProject}
            onAddTeamMember={(projectIndex) => {
              setDraft((curr) => ({
                ...curr,
                projects: curr.projects.map((p, i) =>
                  i === projectIndex ? { ...p, teamMembers: [...p.teamMembers, { name: '', contribution: '' }] } : p,
                ),
              }))
              setSaved(false)
            }}
            onRemoveTeamMember={(projectIndex, memberIndex) => {
              setDraft((curr) => ({
                ...curr,
                projects: curr.projects.map((p, i) =>
                  i === projectIndex ? { ...p, teamMembers: p.teamMembers.filter((_, m) => m !== memberIndex) } : p,
                ),
              }))
              setSaved(false)
            }}
            onUpdateTeamMember={updateTeamMember}
          />

          <AchievementsSection
            achievements={draft.achievements}
            userId={user?.id}
            onAddAchievement={() => {
              setDraft((curr) => ({ ...curr, achievements: [...curr.achievements, emptyAchievement()] }))
              setSaved(false)
            }}
            onRemoveAchievement={(index) => {
              setDraft((curr) => ({ ...curr, achievements: curr.achievements.filter((_, i) => i !== index) }))
              setSaved(false)
            }}
            onUpdateAchievement={updateAchievement}
          />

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
                  onClick={() => { void handlePublish() }}
                >
                  {isLoadingOnline ? 'Loading account…' : isSavingOnline ? 'Publishing…' : 'Publish to community →'}
                </button>
              ) : (
                <Link to="/signin" className="button button-primary" onClick={saveLocalDraft}>
                  Sign in to publish →
                </Link>
              )}
            </div>

            {saved && <p className="alert alert-info" role="status">Draft saved on this device.</p>}
            {onlineStatus && <p className="alert alert-success" role="status">{onlineStatus}</p>}
            {onlineError && <p className="alert alert-error" role="alert">{onlineError}</p>}
          </div>
        </form>

        <LivePreview draft={draft} />
      </div>
    </section>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import ProjectCard from '../../components/cards/ProjectCard'
import { COMMUNITY_TOPICS } from '../../data'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type ProjectStatus,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

const statusOptions: { value: 'all' | ProjectStatus; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'recruiting', label: 'Recruiting' },
  { value: 'building', label: 'Building' },
  { value: 'idea', label: 'Idea' },
  { value: 'completed', label: 'Completed' },
]

export default function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTopic = searchParams.get('topic') || 'All'

  const [projects, setProjects] = useState<PublicProject[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')
  const [topicFilter, setTopicFilter] = useState(initialTopic)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    setTopicFilter(searchParams.get('topic') || 'All')
  }, [searchParams])

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true

    Promise.all([fetchPublicProjects(), fetchPublicProfiles()])
      .then(([projectRows, profileRows]) => {
        if (!active) return
        setProjects(projectRows)
        setProfiles(profileRows)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load community projects.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return projects.filter((project) => {
      if (statusFilter !== 'all' && (project.project_status ?? 'completed') !== statusFilter) {
        return false
      }
      if (topicFilter !== 'All') {
        const lower = topicFilter.toLocaleLowerCase()
        const matchesTopic =
          (project.topics ?? []).some((t) => t.toLocaleLowerCase() === lower) ||
          (project.technologies ?? []).some((t) => t.toLocaleLowerCase().includes(lower))
        if (!matchesTopic) return false
      }
      if (!term) return true
      const author = profilesById.get(project.user_id)
      const haystack = [
        project.title,
        project.description,
        project.contribution ?? '',
        author?.display_name ?? '',
        ...(project.technologies ?? []),
        ...(project.topics ?? []),
        ...(project.roles_needed ?? []),
        ...(project.team_members ?? []).flatMap((m) => [m.name, m.contribution]),
      ]
        .join(' ')
        .toLocaleLowerCase()
      return haystack.includes(term)
    })
  }, [profilesById, projects, query, statusFilter, topicFilter])

  function selectTopic(topic: string) {
    setTopicFilter(topic)
    const next = new URLSearchParams(searchParams)
    if (topic === 'All') {
      next.delete('topic')
    } else {
      next.set('topic', topic)
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Projects & teams"
        title="Show the work behind the work."
        description="Explore what Next Wave teams are building, see who contributed what, and find projects open to new collaborators."
        tone="amber"
        stats={[
          { value: isLoading ? '—' : projects.length, label: 'published builds' },
          { value: isLoading ? '—' : projects.filter((p) => p.project_status === 'recruiting').length, label: 'recruiting now' },
          { value: COMMUNITY_TOPICS.length, label: 'focus areas' },
        ]}
        actions={
          <Link to="/profile/edit#projects" className="button button-primary button-sm">
            + Share a project
          </Link>
        }
      />

      <div className="filter-toolbar">
        <div className="search-row">
          <label className="sr-only" htmlFor="project-search">Search projects, technologies, roles, or teammates</label>
          <input
            id="project-search"
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects, technologies, teammates, or roles needed…"
          />
          {(query || statusFilter !== 'all' || topicFilter !== 'All') && (
            <button
              type="button"
              className="button button-ghost button-sm"
              onClick={() => { setQuery(''); setStatusFilter('all'); selectTopic('All') }}
            >
              Reset
            </button>
          )}
        </div>

        <div className="chip-bar" role="group" aria-label="Filter by project status">
          {statusOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`filter-chip ${statusFilter === option.value ? 'active' : ''}`}
              onClick={() => setStatusFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="chip-bar" role="group" aria-label="Filter by topic">
          <button
            type="button"
            className={`filter-chip ${topicFilter === 'All' ? 'active' : ''}`}
            onClick={() => selectTopic('All')}
          >
            All topics
          </button>
          {COMMUNITY_TOPICS.map((topic) => (
            <button
              key={topic.slug}
              type="button"
              className={`filter-chip ${topicFilter === topic.slug ? 'active' : ''}`}
              onClick={() => selectTopic(topic.slug)}
            >
              {topic.name}
            </button>
          ))}
        </div>
      </div>

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to browse live projects"
          description="Add your Supabase URL and publishable key to .env.local to show community builds and team contributions."
        />
      ) : error ? (
        <EmptyState title="Could not load projects" description={error} variant="error" />
      ) : isLoading ? (
        <div className="grid-2">
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? 'No community projects published yet' : 'No projects match these filters'}
          description={
            projects.length === 0
              ? 'Publish your first project and credit every teammate who helped build it.'
              : 'Try broadening your status, topic, or search filters.'
          }
          action={
            <Link to="/profile/edit#projects" className="button button-primary button-sm" style={{ marginTop: 6 }}>
              Share a project →
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-muted" style={{ fontSize: 13, marginBottom: 16 }}>
            Showing {filtered.length} project{filtered.length === 1 ? '' : 's'}
          </p>
          <div className="grid-2">
            {filtered.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                author={profilesById.get(project.user_id)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

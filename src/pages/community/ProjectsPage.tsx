import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProjectCard from '../../components/cards/ProjectCard'
import { StaggerGroup, StaggerItem, TiltCard } from '../../components/motion/MotionPrimitives'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import FilterBar from '../../components/ui/FilterBar'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import { COMMUNITY_TOPICS } from '../../data'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  getProjectStatusLabel,
  isSafeHttpUrl,
  type ProjectStatus,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

const statusOptions: { value: 'all' | ProjectStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'recruiting', label: 'Recruiting' },
  { value: 'building', label: 'Building' },
  { value: 'idea', label: 'Idea' },
  { value: 'completed', label: 'Completed' },
]

const PAGE_SIZE = 9

export default function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTopic = searchParams.get('topic') || 'All'

  const [projects, setProjects] = useState<PublicProject[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')
  const [topicFilter, setTopicFilter] = useState(initialTopic)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    setTopicFilter(searchParams.get('topic') || 'All')
  }, [searchParams])

  useEffect(() => {
    setPage(1)
  }, [query, statusFilter, topicFilter])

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

  const spotlight = !query && statusFilter === 'all' && topicFilter === 'All' && page === 1
    ? filtered[0] ?? null
    : null
  const listItems = spotlight ? filtered.slice(1) : filtered
  const paginated = useMemo(
    () => listItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [listItems, page],
  )

  function selectTopic(topic: string) {
    setTopicFilter(topic)
    const next = new URLSearchParams(searchParams)
    if (topic === 'All') next.delete('topic')
    else next.set('topic', topic)
    setSearchParams(next, { replace: true })
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Projects & teams"
        title="Show the work behind the work."
        description="Explore what Next Wave teams are building, see who contributed what, and find projects open to new collaborators."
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

      {/* Featured Spotlight with interactive 3D tilt sheen */}
      {spotlight && !isLoading && (
        <div style={{ marginBottom: 28 }}>
          <TiltCard maxDeg={2.5}>
            <article className="nw-card nw-card-spotlight nw-grid" style={{ alignItems: 'center', padding: 24 }}>
              <div className="nw-col-7">
                {isSafeHttpUrl(spotlight.cover_image_url) ? (
                  <Link to={`/projects/${spotlight.id}`} className="project-media-frame" style={{ aspectRatio: '16 / 9' }}>
                    <img src={spotlight.cover_image_url} alt={`${spotlight.title} cover`} />
                  </Link>
                ) : (
                  <Link to={`/projects/${spotlight.id}`} className="project-procedural-cover" style={{ aspectRatio: '16 / 9' }}>
                    <span style={{ fontSize: 24 }}>{spotlight.title}</span>
                  </Link>
                )}
              </div>
              <div className="nw-col-5" style={{ display: 'grid', gap: 12 }}>
                <div className="tag-list">
                  <Badge tone="accent">Featured build</Badge>
                  <Badge>{getProjectStatusLabel(spotlight.project_status)}</Badge>
                </div>
                <h2 style={{ margin: 0 }}>{spotlight.title}</h2>
                {spotlight.description && (
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14.5 }}>
                    {spotlight.description}
                  </p>
                )}
                <div className="tag-list">
                  {(spotlight.technologies ?? []).slice(0, 5).map((tech) => (
                    <Badge key={tech}>{tech}</Badge>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                  <Link to={`/projects/${spotlight.id}`} className="button button-primary button-sm">
                    Open case study →
                  </Link>
                  {isSafeHttpUrl(spotlight.demo_url) && (
                    <a href={spotlight.demo_url} target="_blank" rel="noreferrer" className="button button-secondary button-sm">
                      Live demo ↗
                    </a>
                  )}
                </div>
              </div>
            </article>
          </TiltCard>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <Tabs
          ariaLabel="Filter by project status"
          value={statusFilter}
          onChange={setStatusFilter}
          items={statusOptions}
        />
        <Tabs
          ariaLabel="Project layout view"
          value={viewMode}
          onChange={setViewMode}
          items={[
            { value: 'grid', label: 'Grid' },
            { value: 'list', label: 'List' },
          ]}
        />
      </div>

      <FilterBar>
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
      </FilterBar>

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to browse live projects"
          description="Add your Supabase URL and publishable key to .env.local to show community builds and team contributions."
        />
      ) : error ? (
        <EmptyState title="Could not load projects" description={error} variant="error" />
      ) : isLoading ? (
        <div className="grid-3">
          <Skeleton variant="card" count={3} />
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
      ) : listItems.length > 0 ? (
        <>
          <StaggerGroup className={viewMode === 'grid' ? 'grid-3' : ''} stagger={0.04}>
            <div style={viewMode === 'list' ? { display: 'grid', gap: 14 } : { display: 'contents' }}>
              {paginated.map((project) => {
                const author = profilesById.get(project.user_id)
                if (viewMode === 'list') {
                  return (
                    <StaggerItem key={project.id}>
                      <article className="nw-card nw-card-interactive" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                        <div style={{ display: 'grid', gap: 6, maxWidth: '68ch' }}>
                          <div className="tag-list">
                            <Badge tone="accent">{getProjectStatusLabel(project.project_status)}</Badge>
                            {(project.technologies ?? []).slice(0, 4).map((t) => <Badge key={t}>{t}</Badge>)}
                          </div>
                          <h3 style={{ margin: 0 }}>
                            <Link to={`/projects/${project.id}`}>{project.title}</Link>
                          </h3>
                          {project.description && (
                            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>
                              {project.description}
                            </p>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          {author && <Link to={`/members/${author.slug}`} className="text-muted" style={{ fontSize: 12.5 }}>{author.display_name}</Link>}
                          <Link to={`/projects/${project.id}`} className="button button-secondary button-sm">Details →</Link>
                        </div>
                      </article>
                    </StaggerItem>
                  )
                }
                return (
                  <StaggerItem key={project.id}>
                    <ProjectCard project={project} author={author} />
                  </StaggerItem>
                )
              })}
            </div>
          </StaggerGroup>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={listItems.length}
            onPageChange={setPage}
            label="projects"
          />
        </>
      ) : null}
    </section>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import { isSafeHttpUrl } from '../../lib/format'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import {
  fetchLearningResources,
  fetchMyLearningProgress,
  setLearningProgress,
  type LearningProgressStatus,
  type PublicLearningResource,
} from '../../lib/hubsApi'
import { supabaseIsConfigured } from '../../lib/supabase'

const PROGRESS_OPTIONS: { value: LearningProgressStatus; label: string }[] = [
  { value: 'saved', label: 'Saved' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

export default function LearnPage({ user }: { user: User | null }) {
  const [resources, setResources] = useState<PublicLearningResource[]>([])
  const [progress, setProgress] = useState<Map<string, LearningProgressStatus>>(new Map())
  const [topicFilter, setTopicFilter] = useState('All')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')
  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([
      fetchLearningResources(),
      userId ? fetchMyLearningProgress(userId) : Promise.resolve(new Map<string, LearningProgressStatus>()),
    ])
      .then(([rows, progressMap]) => {
        if (!active) return
        setResources(rows)
        setProgress(progressMap)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load learning resources right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [userId])

  const topics = useMemo(() => {
    const unique = new Set(resources.map((item) => item.topic))
    return ['All', ...unique]
  }, [resources])

  const visible = useMemo(() => {
    if (topicFilter === 'All') return resources
    return resources.filter((item) => item.topic === topicFilter)
  }, [resources, topicFilter])

  const featured = resources.find((r) => r.is_featured)
  const doneCount = [...progress.values()].filter((s) => s === 'done').length

  async function toggleProgress(resourceId: string, nextStatus: LearningProgressStatus) {
    if (!user) return
    const current = progress.get(resourceId) ?? null
    const target = current === nextStatus ? null : nextStatus
    setBusyId(resourceId)
    setError('')

    try {
      await setLearningProgress(resourceId, user.id, target)
      const updated = new Map(progress)
      if (target === null) updated.delete(resourceId)
      else updated.set(resourceId, target)
      setProgress(updated)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not save your progress right now.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Learning hub"
        title="Curated paths for real building."
        description="High-signal free resources, roadmaps, and DSA practice curated so members can learn the basics fast and start shipping real projects."
        tone="green"
        stats={[
          { value: isLoading ? '—' : resources.length, label: 'curated guides' },
          { value: isLoading ? '—' : Math.max(0, topics.length - 1), label: 'topics' },
          ...(user ? [{ value: `${doneCount}/${resources.length}`, label: 'completed' }] : [{ value: 'Free', label: 'open access' }]),
        ]}
        actions={
          <Link to="/projects" className="button button-secondary button-sm">
            Apply it in a project →
          </Link>
        }
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>{error}</p>}

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load the learning hub"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to view curated resources and track progress."
        />
      ) : isLoading ? (
        <div className="grid-3">
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
        </div>
      ) : (
        <>
          {featured && isSafeHttpUrl(featured.url) && (
            <div
              className="collab-banner"
              style={{ marginBottom: 32, gridTemplateColumns: '1fr auto', alignItems: 'center' }}
            >
              <div>
                <span className="tag tag-amber" style={{ marginBottom: 12 }}>Featured DSA roadmap</span>
                <h2>{featured.title}</h2>
                <p style={{ marginBottom: 0 }}>{featured.description}</p>
              </div>
              <a href={featured.url} target="_blank" rel="noreferrer" className="button button-primary">
                Open DSA sheet ↗
              </a>
            </div>
          )}

          {topics.length > 1 && (
            <div className="chip-bar" role="group" aria-label="Filter learning resources by topic" style={{ marginBottom: 22 }}>
              {topics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className={`filter-chip ${topicFilter === topic ? 'active' : ''}`}
                  onClick={() => setTopicFilter(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <EmptyState
              title="No matching learning resources"
              description="Try selecting a different topic filter or check back soon as new curated guides are added."
            />
          ) : (
            <div className="grid-3">
              {visible.map((resource) => {
                const myStatus = progress.get(resource.id)
                const isBusy = busyId === resource.id

                return (
                  <article key={resource.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="tag-list">
                      <span className="tag tag-cyan">{resource.topic}</span>
                      <span className="tag">{resource.level}</span>
                    </div>
                    <h3>{resource.title}</h3>
                    <p>{resource.description}</p>

                    {user && (
                      <div className="chip-bar" role="group" aria-label={`Track progress for ${resource.title}`} style={{ marginTop: 4 }}>
                        {PROGRESS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={isBusy}
                            aria-pressed={myStatus === opt.value}
                            className={`filter-chip ${myStatus === opt.value ? 'active' : ''}`}
                            onClick={() => { void toggleProgress(resource.id, opt.value) }}
                          >
                            {myStatus === opt.value ? `✓ ${opt.label}` : opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                      {isSafeHttpUrl(resource.url) && (
                        <a href={resource.url} target="_blank" rel="noreferrer" className="text-link">
                          Open resource ↗
                        </a>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}

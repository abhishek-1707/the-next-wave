import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import { useToast } from '../../components/ui/Toast'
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
  const { pushToast } = useToast()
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
  const pct = resources.length > 0 ? Math.round((doneCount / resources.length) * 100) : 0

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
      pushToast(target ? `Marked as ${target.replace('_', ' ')}` : 'Progress cleared', 'success')
    } catch (caught) {
      const msg = getBackendErrorMessage(caught, 'Could not save your progress right now.')
      setError(msg)
      pushToast(msg, 'error')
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
        stats={[
          { value: isLoading ? '—' : resources.length, label: 'curated guides' },
          { value: isLoading ? '—' : Math.max(0, topics.length - 1), label: 'topics' },
          ...(user ? [{ value: `${pct}%`, label: 'completed' }] : [{ value: 'Free', label: 'open access' }]),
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
          <Skeleton variant="card" count={3} />
        </div>
      ) : (
        <>
          {featured && isSafeHttpUrl(featured.url) && (
            <div className="nw-card nw-card-spotlight" style={{ marginBottom: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 18 }}>
              <div style={{ maxWidth: '64ch' }}>
                <Badge tone="accent">Featured DSA roadmap</Badge>
                <h2 style={{ margin: '12px 0 8px' }}>{featured.title}</h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{featured.description}</p>
              </div>
              <a href={featured.url} target="_blank" rel="noreferrer" className="button button-primary">
                Open DSA sheet ↗
              </a>
            </div>
          )}

          {user && resources.length > 0 && (
            <div className="nw-card" style={{ marginBottom: 24, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <strong>Your learning progress</strong>
                <span className="mono text-muted">{doneCount} / {resources.length} completed ({pct}%)</span>
              </div>
              <div className="progress-track">
                <i style={{ width: `${pct}%`, transition: 'width 0.3s ease' }} />
              </div>
            </div>
          )}

          {topics.length > 1 && (
            <div style={{ marginBottom: 22 }}>
              <Tabs
                ariaLabel="Filter learning resources by topic"
                value={topicFilter}
                onChange={setTopicFilter}
                items={topics.map((topic) => ({ value: topic, label: topic }))}
              />
            </div>
          )}

          {visible.length === 0 ? (
            <EmptyState
              title="No matching learning resources"
              description="Try selecting a different topic filter or check back soon as new curated guides are added."
            />
          ) : (
            <StaggerGroup className="grid-3">
              {visible.map((resource) => {
                const myStatus = progress.get(resource.id)
                const isBusy = busyId === resource.id

                return (
                  <StaggerItem key={resource.id}>
                    <article className="nw-card nw-card-interactive" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div className="tag-list">
                        <Badge tone="accent">{resource.topic}</Badge>
                        <Badge>{resource.level}</Badge>
                        {myStatus === 'done' && <Badge tone="ok">✓ Done</Badge>}
                      </div>
                      <h3 style={{ margin: 0 }}>{resource.title}</h3>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>{resource.description}</p>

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

                      <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                        {isSafeHttpUrl(resource.url) && (
                          <a href={resource.url} target="_blank" rel="noreferrer" className="text-link">
                            Open resource ↗
                          </a>
                        )}
                      </div>
                    </article>
                  </StaggerItem>
                )
              })}
            </StaggerGroup>
          )}
        </>
      )}
    </section>
  )
}

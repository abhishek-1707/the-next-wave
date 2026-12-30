import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import TimelineList from '../../components/ui/TimelineList'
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

  // Deduplicate "All topics" / "All" from database records so tabs never duplicate
  const topics = useMemo(() => {
    const unique = new Set<string>()
    for (const item of resources) {
      const clean = item.topic.trim()
      if (!clean || /^all(\s+topics)?$/i.test(clean)) continue
      unique.add(clean)
    }
    return ['All', ...unique]
  }, [resources])

  const visible = useMemo(() => {
    if (topicFilter === 'All') return resources
    return resources.filter((item) => item.topic === topicFilter)
  }, [resources, topicFilter])

  const featured = resources.find((r) => r.is_featured)
  const showFeatured = Boolean(
    featured && isSafeHttpUrl(featured.url) && (topicFilter === 'All' || topicFilter === featured.topic),
  )
  const doneCount = [...progress.values()].filter((s) => s === 'done').length
  const inProgressCount = [...progress.values()].filter((s) => s === 'in_progress').length
  const pct = resources.length > 0 ? Math.round((doneCount / resources.length) * 100) : 0
  const inProgressPct = resources.length > 0 ? Math.round((inProgressCount / resources.length) * 100) : 0
  const trackSummaries = useMemo(() => {
    const map = new Map<string, { total: number; done: number; active: number }>()
    for (const r of resources) {
      const clean = r.topic.trim()
      if (!clean || /^all(\s+topics)?$/i.test(clean)) continue
      const entry = map.get(clean) ?? { total: 0, done: 0, active: 0 }
      entry.total += 1
      const st = progress.get(r.id)
      if (st === 'done') entry.done += 1
      else if (st === 'in_progress') entry.active += 1
      map.set(clean, entry)
    }
    return [...map.entries()]
  }, [progress, resources])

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
      <div className="editorial-subflow">
        <PageHeader
          eyebrow="Learning journey"
          title="Curated paths for real building."
          description="High-signal free resources, roadmaps, and DSA practice ordered so members learn fundamentals fast and ship real projects."
          variant="compact"
          stats={[
            { value: isLoading ? '—' : resources.length, label: 'guides' },
            { value: isLoading ? '—' : Math.max(0, topics.length - 1), label: 'tracks' },
            ...(user ? [{ value: `${pct}%`, label: 'completed' }] : [{ value: 'Free', label: 'open access' }]),
          ]}
          actions={
            <Link to="/projects" className="button button-secondary">
              Apply it in a project →
            </Link>
          }
        />

        {error && <p className="alert alert-error" role="alert">{error}</p>}

        {!supabaseIsConfigured ? (
          <EmptyState
            title="Connect Supabase to load the learning hub"
            description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to view curated resources and track progress."
          />
        ) : isLoading ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <Skeleton variant="row" count={4} />
          </div>
        ) : (
          <>
            {showFeatured && featured && (
              <div data-glass="" className="editorial-invite">
                <div style={{ maxWidth: '62ch', display: 'grid', gap: 8 }}>
                  <Badge tone="accent">Featured DSA roadmap</Badge>
                  <h3>{featured.title}</h3>
                  <p style={{ margin: 0 }}>{featured.description}</p>
                </div>
                <a href={featured.url} target="_blank" rel="noreferrer" className="button button-primary">
                  Open DSA sheet ↗
                </a>
              </div>
            )}

            {user && resources.length > 0 && (
              <div data-glass="" className="nw-glass-container nw-glass-container-subtle" style={{ display: 'grid', gap: 16 }}>
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <strong>Your learning progress</strong>
                    <span className="mono text-muted">
                      {doneCount} done · {inProgressCount} in progress / {resources.length} total ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track" style={{ display: 'flex' }}>
                    <i style={{ width: `${pct}%`, transition: 'width 0.3s ease', background: 'var(--status-success)' }} />
                    <i style={{ width: `${inProgressPct}%`, transition: 'width 0.3s ease', background: 'var(--accent)', opacity: 0.72 }} />
                  </div>
                </div>
                {trackSummaries.length > 0 && (
                  <div className="grid-4" style={{ gap: 12 }}>
                    {trackSummaries.map(([track, info]) => {
                      const tPct = Math.round((info.done / info.total) * 100)
                      const tActivePct = Math.round((info.active / info.total) * 100)
                      return (
                        <button
                          key={track}
                          type="button"
                          onClick={() => setTopicFilter(track)}
                          style={{
                            textAlign: 'left',
                            padding: '10px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: `1px solid ${topicFilter === track ? 'var(--border-accent)' : 'var(--border)'}`,
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'grid',
                            gap: 6,
                          }}
                        >
                          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>{track}</span>
                          <span className="mono text-muted" style={{ fontSize: 11 }}>{info.done}/{info.total} done</span>
                          <div className="progress-track" style={{ height: 5, display: 'flex' }}>
                            <i style={{ width: `${tPct}%`, background: 'var(--status-success)' }} />
                            <i style={{ width: `${tActivePct}%`, background: 'var(--accent)', opacity: 0.72 }} />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {topics.length > 1 && (
              <div style={{ minWidth: 0 }}>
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
              <div style={{ maxWidth: 820 }}>
                <TimelineList
                  items={visible.map((resource, idx) => {
                    const myStatus = progress.get(resource.id)
                    const isBusy = busyId === resource.id

                    return {
                      id: resource.id,
                      content: (
                        <div style={{ display: 'grid', gap: 8 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                            <span className="mono text-muted" style={{ fontSize: 11.5 }}>{String(idx + 1).padStart(2, '0')}</span>
                            <Badge tone="accent">{resource.topic}</Badge>
                            <Badge>{resource.level}</Badge>
                            {myStatus === 'done' && <Badge tone="ok">✓ Done</Badge>}
                          </div>
                          <h3 style={{ margin: 0, fontSize: 21 }}>{resource.title}</h3>
                          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14.5, maxWidth: '64ch' }}>
                            {resource.description}
                          </p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 4 }}>
                            {isSafeHttpUrl(resource.url) && (
                              <a href={resource.url} target="_blank" rel="noreferrer" className="text-link">
                                Open resource ↗
                              </a>
                            )}
                            {user && (
                              <div className="chip-bar" role="group" aria-label={`Track progress for ${resource.title}`}>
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
                          </div>
                        </div>
                      ),
                    }
                  })}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

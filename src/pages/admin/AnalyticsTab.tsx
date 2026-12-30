import { useEffect, useState } from 'react'
import Skeleton from '../../components/ui/Skeleton'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabase, supabaseIsConfigured } from '../../lib/supabase'

type KpiSnapshot = {
  publishedProfiles: number
  verifiedProfiles: number
  publishedProjects: number
  activeProjects: number
  publishedPosts: number
  publishedComments: number
  joinRequestsTotal: number
  joinRequestsAccepted: number
  eventRsvps: number
  learningItemsTracked: number
  openReports: number
  staleOpenReports: number
}

const ZERO_KPIS: KpiSnapshot = {
  publishedProfiles: 0,
  verifiedProfiles: 0,
  publishedProjects: 0,
  activeProjects: 0,
  publishedPosts: 0,
  publishedComments: 0,
  joinRequestsTotal: 0,
  joinRequestsAccepted: 0,
  eventRsvps: 0,
  learningItemsTracked: 0,
  openReports: 0,
  staleOpenReports: 0,
}

async function fetchCount(
  table: string,
  applyFilter?: (q: ReturnType<ReturnType<NonNullable<typeof supabase>['from']>['select']>) => ReturnType<ReturnType<NonNullable<typeof supabase>['from']>['select']>,
): Promise<number> {
  if (!supabase) return 0
  let query = supabase.from(table).select('*', { count: 'exact', head: true })
  if (applyFilter) query = applyFilter(query)
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
}

export default function AnalyticsTab() {
  const [kpis, setKpis] = useState<KpiSnapshot>(ZERO_KPIS)
  const [loading, setLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    if (!supabaseIsConfigured || !supabase) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()

    Promise.all([
      fetchCount('profiles', (q) => q.eq('status', 'approved')),
      fetchCount('profiles', (q) => q.neq('verification_level', 'registered')),
      fetchCount('projects', (q) => q.eq('status', 'approved')),
      fetchCount('projects', (q) => q.eq('status', 'approved').in('project_status', ['recruiting', 'building'])),
      fetchCount('posts', (q) => q.eq('status', 'published')),
      fetchCount('comments', (q) => q.eq('status', 'published')),
      fetchCount('project_join_requests'),
      fetchCount('project_join_requests', (q) => q.eq('status', 'accepted')),
      fetchCount('event_rsvps'),
      fetchCount('user_learning_progress'),
      fetchCount('reports', (q) => q.in('status', ['open', 'reviewing'])),
      fetchCount('reports', (q) => q.in('status', ['open', 'reviewing']).lt('created_at', fortyEightHoursAgo)),
    ])
      .then(([
        publishedProfiles,
        verifiedProfiles,
        publishedProjects,
        activeProjects,
        publishedPosts,
        publishedComments,
        joinRequestsTotal,
        joinRequestsAccepted,
        eventRsvps,
        learningItemsTracked,
        openReports,
        staleOpenReports,
      ]) => {
        if (!active) return
        setKpis({
          publishedProfiles,
          verifiedProfiles,
          publishedProjects,
          activeProjects,
          publishedPosts,
          publishedComments,
          joinRequestsTotal,
          joinRequestsAccepted,
          eventRsvps,
          learningItemsTracked,
          openReports,
          staleOpenReports,
        })
        setUpdatedAt(new Date())
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load community metrics right now.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [refreshTick])

  const cards = [
    { label: 'Published profiles', value: kpis.publishedProfiles, hint: '30d target: 15+ · 90d: 70+', target: 15 },
    { label: 'Verified members', value: kpis.verifiedProfiles, hint: '30d target: 5 · 90d: 25+', target: 5 },
    { label: 'Published projects', value: kpis.publishedProjects, hint: `${kpis.activeProjects} recruiting or building`, target: 10 },
    { label: 'Community posts', value: kpis.publishedPosts, hint: `${kpis.publishedComments} published comments`, target: 25 },
    { label: 'Join requests', value: kpis.joinRequestsTotal, hint: `${kpis.joinRequestsAccepted} accepted`, target: 10 },
    { label: 'Event RSVPs', value: kpis.eventRsvps, hint: 'Interested + Going combined', target: 30 },
    { label: 'Learning items tracked', value: kpis.learningItemsTracked, hint: 'Saved, in progress & done', target: 20 },
    {
      label: 'Open reports',
      value: kpis.openReports,
      hint: kpis.staleOpenReports > 0 ? `${kpis.staleOpenReports} older than 48h` : '0 older than 48h',
      alert: kpis.staleOpenReports > 0,
      target: 0,
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 20, margin: 0 }}>Community pulse (privacy-first)</h2>
          <p className="text-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
            Live aggregate counts computed directly from PostgreSQL under your RLS policies — no extra trackers.
            {updatedAt ? ` Updated ${updatedAt.toLocaleTimeString()}.` : ''}
          </p>
        </div>
        <button
          type="button"
          className="button button-secondary button-sm"
          disabled={loading}
          onClick={() => setRefreshTick((n) => n + 1)}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {loading ? (
        <div className="grid-4">
          <Skeleton variant="card" count={8} />
        </div>
      ) : (
        <div className="grid-4">
          {cards.map((card) => {
            const pct = card.target > 0 ? Math.min(100, Math.round((card.value / card.target) * 100)) : 0
            return (
              <article
                key={card.label}
                data-glass=""
                className="nw-card"
                style={{
                  display: 'grid',
                  gap: 8,
                  borderColor: card.alert ? 'var(--status-danger-border)' : undefined,
                }}
              >
                <span className="mono text-muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {card.label}
                </span>
                <strong style={{ fontFamily: 'var(--font-display)', fontSize: 32, lineHeight: 1.05, color: card.alert ? 'var(--status-danger)' : 'var(--text-primary)' }}>
                  {card.value}
                </strong>
                {card.target > 0 && (
                  <div className="progress-track" aria-hidden="true">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                )}
                <span className="text-secondary" style={{ fontSize: 12, color: card.alert ? 'var(--status-danger)' : undefined }}>
                  {card.hint}
                </span>
              </article>
            )
          })}
        </div>
      )}

      <p className="text-muted" style={{ margin: 0, fontSize: 12.5 }}>
        Note: Total <code>auth.users</code> sign-ups and distinct weekly active members (WAM) require running the SQL queries in <code>docs/phase-5-analytics-and-growth-plan.md</code> inside Supabase SQL Editor.
      </p>
    </div>
  )
}

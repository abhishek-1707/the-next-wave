import { useEffect, useState } from 'react'
import EmptyState from '../../components/ui/EmptyState'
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
    { label: 'Published profiles', value: kpis.publishedProfiles, hint: '30d target: 15+ · 90d: 70+' },
    { label: 'Verified members', value: kpis.verifiedProfiles, hint: '30d target: 5 · 90d: 25+' },
    { label: 'Published projects', value: kpis.publishedProjects, hint: `${kpis.activeProjects} recruiting or building` },
    { label: 'Community posts', value: kpis.publishedPosts, hint: `${kpis.publishedComments} published comments` },
    { label: 'Join requests', value: kpis.joinRequestsTotal, hint: `${kpis.joinRequestsAccepted} accepted` },
    { label: 'Event RSVPs', value: kpis.eventRsvps, hint: 'Interested + Going combined' },
    { label: 'Learning items tracked', value: kpis.learningItemsTracked, hint: 'Saved, in progress & done' },
    {
      label: 'Open reports',
      value: kpis.openReports,
      hint: kpis.staleOpenReports > 0 ? `${kpis.staleOpenReports} older than 48h` : '0 older than 48h',
      alert: kpis.staleOpenReports > 0,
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
        <EmptyState title="Calculating community KPIs…" description="Fetching live aggregate counts from Supabase." />
      ) : (
        <div className="grid-4">
          {cards.map((card) => (
            <article
              key={card.label}
              className="card"
              style={{
                display: 'grid',
                gap: 6,
                borderColor: card.alert ? 'var(--accent-terracotta)' : undefined,
              }}
            >
              <span className="text-muted" style={{ fontSize: 12 }}>{card.label}</span>
              <strong style={{ fontSize: 30, lineHeight: 1.1 }}>{card.value}</strong>
              <span className={card.alert ? '' : 'text-secondary'} style={{ fontSize: 12, color: card.alert ? 'var(--accent-terracotta)' : undefined }}>
                {card.hint}
              </span>
            </article>
          ))}
        </div>
      )}

      <p className="text-muted" style={{ margin: 0, fontSize: 12.5 }}>
        Note: Total <code>auth.users</code> sign-ups and distinct weekly active members (WAM) require running the SQL queries in <code>docs/phase-5-analytics-and-growth-plan.md</code> inside Supabase SQL Editor.
      </p>
    </div>
  )
}

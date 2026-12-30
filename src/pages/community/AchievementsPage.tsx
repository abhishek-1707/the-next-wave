import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import TimelineList from '../../components/ui/TimelineList'
import {
  fetchPublicAchievements,
  fetchPublicProfiles,
  isSafeHttpUrl,
  type PublicAchievement,
  type PublicProfile,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { formatCalendarDate } from '../../lib/format'
import { supabaseIsConfigured } from '../../lib/supabase'

const PAGE_SIZE = 12

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<PublicAchievement[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [filterMode, setFilterMode] = useState<'all' | 'with_proof'>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true

    Promise.all([fetchPublicAchievements(), fetchPublicProfiles()])
      .then(([achRows, profileRows]) => {
        if (!active) return
        setAchievements(achRows)
        setProfiles(profileRows)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load achievements right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    setPage(1)
  }, [filterMode, query])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const withProofCount = useMemo(
    () => achievements.filter((item) => isSafeHttpUrl(item.evidence_url)).length,
    [achievements],
  )
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return achievements.filter((item) => {
      if (filterMode === 'with_proof' && !isSafeHttpUrl(item.evidence_url)) return false
      if (!q) return true
      const authorName = profilesById.get(item.user_id)?.display_name ?? ''
      return `${item.title} ${item.details ?? ''} ${authorName}`.toLowerCase().includes(q)
    })
  }, [achievements, filterMode, profilesById, query])
  const paginated = useMemo(
    () => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [visible, page],
  )

  return (
    <section className="page-shell wrap">
      <div className="editorial-subflow">
        <PageHeader
          eyebrow="Community chronicle"
          title="Celebrate real progress."
          description="Awards, certificates, hackathon finishes, and project milestones shared by members. Evidence links stay transparent — Next Wave only marks credentials verified when reviewed."
          variant="compact"
          stats={achievements.length > 0 ? [
            { value: achievements.length, label: 'milestones' },
            { value: withProofCount, label: 'with proof' },
            { value: profiles.length, label: 'builders' },
          ] : undefined}
          actions={
            <Link to="/profile/edit#achievements" className="button button-primary">
              + Share a milestone
            </Link>
          }
        />

        {achievements.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
            <Tabs
              ariaLabel="Filter achievements"
              value={filterMode}
              onChange={setFilterMode}
              items={[
                { value: 'all', label: 'All milestones', count: achievements.length },
                { value: 'with_proof', label: 'With proof link', count: withProofCount },
              ]}
            />
            <input
              type="search"
              className="search-input search-input-glass"
              aria-label="Search achievements"
              placeholder="Search titles or members…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: '100%', maxWidth: 280 }}
            />
          </div>
        )}

        {!supabaseIsConfigured ? (
          <EmptyState
            title="Connect Supabase to view community achievements"
            description="Add your Supabase URL and publishable key to .env.local to load published milestones."
          />
        ) : error ? (
          <EmptyState title="Could not load achievements" description={error} variant="error" />
        ) : isLoading ? (
          <div style={{ maxWidth: 740, display: 'grid', gap: 14 }}>
            <Skeleton variant="row" count={3} />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title={achievements.length === 0 ? 'No milestones shared yet' : 'No matching milestones'}
            description={
              achievements.length === 0
                ? 'Add a certificate, competition result, or project milestone to start the community chronicle.'
                : 'Try clearing your search or switching back to All milestones.'
            }
            action={
              achievements.length === 0 ? (
                <Link to="/profile/edit#achievements" className="button button-primary button-sm" style={{ marginTop: 4 }}>
                  Share the first milestone →
                </Link>
              ) : (
                <button type="button" className="button button-secondary button-sm" onClick={() => { setFilterMode('all'); setQuery('') }}>
                  Reset filters
                </button>
              )
            }
          />
        ) : (
          <div style={{ maxWidth: 820 }}>
            <TimelineList
              items={paginated.map((item) => {
                const author = profilesById.get(item.user_id)
                const hasProof = isSafeHttpUrl(item.evidence_url)
                return {
                  id: item.id,
                  content: (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                        <Badge tone={hasProof ? 'accent' : 'neutral'}>{hasProof ? 'Proof link attached (unreviewed)' : 'Self-published'}</Badge>
                        {item.occurred_on && (
                          <span className="mono text-muted" style={{ fontSize: 12 }}>
                            {formatCalendarDate(item.occurred_on)}
                          </span>
                        )}
                      </div>
                      <h3 style={{ margin: 0, fontSize: 21 }}>{item.title}</h3>
                      {item.details && (
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14.5, maxWidth: '64ch' }}>
                          {item.details}
                        </p>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', fontSize: 13 }}>
                        <span className="text-muted">
                          {author ? (
                            <>by <Link to={`/members/${author.slug}`} className="text-link">{author.display_name}</Link></>
                          ) : 'Community member'}
                        </span>
                        {hasProof && (
                          <a href={item.evidence_url!} target="_blank" rel="noreferrer" className="text-link">
                            View proof ↗
                          </a>
                        )}
                      </div>
                    </div>
                  ),
                }
              })}
            />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={visible.length}
              onPageChange={setPage}
              label="milestones"
            />
          </div>
        )}
      </div>
    </section>
  )
}

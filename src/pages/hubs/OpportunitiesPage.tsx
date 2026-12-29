import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import { useToast } from '../../components/ui/Toast'
import {
  fetchMyOpportunityBookmarks,
  fetchOpenOpportunities,
  toggleOpportunityBookmark,
  type OpportunityRow,
  type OpportunityType,
  type WorkMode,
} from '../../lib/ecosystemApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { formatCalendarDate, isSafeHttpUrl } from '../../lib/format'
import { supabaseIsConfigured } from '../../lib/supabase'

type OpportunitiesPageProps = {
  user: User | null
}

const TYPE_FILTERS: { value: 'all' | 'saved' | OpportunityType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open_source', label: 'Open Source' },
  { value: 'fellowship', label: 'Fellowships' },
  { value: 'internship', label: 'Internships' },
  { value: 'research', label: 'Research' },
  { value: 'job', label: 'Jobs' },
  { value: 'grant', label: 'Grants' },
  { value: 'saved', label: 'Saved' },
]

function formatType(value: OpportunityType): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function formatMode(value: WorkMode): string {
  if (value === 'onsite') return 'On-site'
  if (value === 'hybrid') return 'Hybrid'
  return 'Remote'
}

export default function OpportunitiesPage({ user }: OpportunitiesPageProps) {
  const { pushToast } = useToast()
  const [items, setItems] = useState<OpportunityRow[]>([])
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())
  const [typeFilter, setTypeFilter] = useState<'all' | 'saved' | OpportunityType>('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user && typeFilter === 'saved') {
      setTypeFilter('all')
    }
  }, [user, typeFilter])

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
      fetchOpenOpportunities(),
      userId ? fetchMyOpportunityBookmarks(userId) : Promise.resolve(new Set<string>()),
    ])
      .then(([rows, saved]) => {
        if (!active) return
        setItems(rows)
        setBookmarks(saved)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load opportunities right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [userId])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (typeFilter === 'saved' && !bookmarks.has(item.id)) return false
      if (typeFilter !== 'all' && typeFilter !== 'saved' && item.opportunity_type !== typeFilter) return false
      if (!q) return true
      const haystack = [
        item.title,
        item.organization_name,
        item.description,
        item.location,
        ...item.topics,
      ].join(' ').toLowerCase()
      return haystack.includes(q)
    })
  }, [items, bookmarks, typeFilter, query])

  async function handleToggleSave(item: OpportunityRow) {
    if (!user) return
    const isSaved = bookmarks.has(item.id)
    setBusyId(item.id)
    setError('')
    try {
      await toggleOpportunityBookmark(item.id, user.id, !isSaved)
      setBookmarks((prev) => {
        const next = new Set(prev)
        if (isSaved) next.delete(item.id)
        else next.add(item.id)
        return next
      })
      pushToast(isSaved ? 'Removed from saved' : 'Opportunity saved', 'success')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update bookmark.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Curated opportunities"
        title="Turn your proof of work into real roles."
        description="Verified external internships, open-source mentorships, research tracks, and fellowships — posted by admins and verified organizations with transparent official links."
        tone="amber"
        stats={[
          { value: isLoading ? '—' : items.length, label: 'open programs' },
          ...(user ? [{ value: bookmarks.size, label: 'saved' }] : [{ value: 'Direct', label: 'official links' }]),
        ]}
        actions={
          <Link to="/collaborate" className="button button-secondary button-sm">
            Share a verified role →
          </Link>
        }
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <Tabs
          ariaLabel="Filter opportunities by type"
          value={typeFilter}
          onChange={setTypeFilter}
          items={TYPE_FILTERS
            .filter((f) => f.value !== 'saved' || Boolean(user))
            .map((f) => ({
              value: f.value,
              label: f.label,
              count: f.value === 'saved' ? bookmarks.size : undefined,
            }))}
        />
        <input
          type="search"
          className="search-input"
          aria-label="Search opportunities by role, organization, or topic"
          placeholder="Search roles, orgs, topics…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 280 }}
        />
      </div>

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load opportunities"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local."
        />
      ) : isLoading ? (
        <div className="grid-3">
          <Skeleton variant="card" count={3} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={typeFilter === 'saved' ? 'No saved opportunities yet' : 'No matching opportunities'}
          description={
            typeFilter === 'saved'
              ? 'Save programs you want to apply for later.'
              : 'Try clearing a filter or check back soon as new programs are added.'
          }
        />
      ) : (
        <div className="grid-3">
          {filtered.map((item) => {
            const isSaved = bookmarks.has(item.id)
            return (
              <article key={item.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="tag-list">
                  <span className="tag tag-amber">{formatType(item.opportunity_type)}</span>
                  <span className="tag">{formatMode(item.work_mode)}</span>
                  {item.is_featured && <span className="tag tag-cyan">Featured</span>}
                </div>

                <div>
                  <h3 style={{ margin: '0 0 4px' }}>{item.title}</h3>
                  <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>
                    {item.organization_name}{item.location ? ` · ${item.location}` : ''}
                  </p>
                </div>

                <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{item.description}</p>

                <div className="text-muted" style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                  <span><strong>Eligibility:</strong> {item.eligibility}</span>
                  {item.stipend_or_pay && <span><strong>Compensation:</strong> {item.stipend_or_pay}</span>}
                  {item.deadline && <span><strong>Deadline:</strong> {formatCalendarDate(item.deadline)}</span>}
                </div>

                {item.topics.length > 0 && (
                  <div className="tag-list">
                    {item.topics.map((t) => (
                      <span key={t} className="tag">{t}</span>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {isSafeHttpUrl(item.source_url) && (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="button button-primary button-sm"
                    >
                      Official link ↗
                    </a>
                  )}
                  {user && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      aria-pressed={isSaved}
                      className={`filter-chip ${isSaved ? 'active' : ''}`}
                      onClick={() => { void handleToggleSave(item) }}
                    >
                      {isSaved ? '★ Saved' : '☆ Save'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

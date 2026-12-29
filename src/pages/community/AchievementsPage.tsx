import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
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

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<PublicAchievement[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [filterMode, setFilterMode] = useState<'all' | 'with_proof'>('all')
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

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const withProofCount = useMemo(
    () => achievements.filter((item) => isSafeHttpUrl(item.evidence_url)).length,
    [achievements],
  )
  const visible = useMemo(
    () => (filterMode === 'with_proof' ? achievements.filter((item) => isSafeHttpUrl(item.evidence_url)) : achievements),
    [achievements, filterMode],
  )

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Community milestones"
        title="Celebrate real progress."
        description="Awards, certificates, hackathon finishes, and project milestones shared by members. Evidence links stay transparent — Next Wave only marks credentials verified when reviewed."
        stats={[
          { value: isLoading ? '—' : achievements.length, label: 'milestones shared' },
          { value: isLoading ? '—' : withProofCount, label: 'with proof links' },
          { value: isLoading ? '—' : profiles.length, label: 'builders' },
        ]}
        actions={
          <Link to="/profile/edit#achievements" className="button button-primary button-sm">
            + Share a milestone
          </Link>
        }
      />

      {achievements.length > 0 && (
        <div style={{ marginBottom: 22 }}>
          <Tabs
            ariaLabel="Filter achievements"
            value={filterMode}
            onChange={setFilterMode}
            items={[
              { value: 'all', label: 'All milestones', count: achievements.length },
              { value: 'with_proof', label: 'With proof link', count: withProofCount },
            ]}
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
        <div className="grid-2">
          <Skeleton variant="card" count={2} />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title="No milestones shared yet"
          description="Add a certificate, competition result, or project milestone to celebrate progress with the community."
          action={
            <Link to="/profile/edit#achievements" className="button button-primary button-sm" style={{ marginTop: 6 }}>
              Share a milestone →
            </Link>
          }
        />
      ) : (
        <StaggerGroup className="grid-3">
          {visible.map((item) => {
            const author = profilesById.get(item.user_id)
            const hasProof = isSafeHttpUrl(item.evidence_url)
            return (
              <StaggerItem key={item.id}>
                <article className="nw-card nw-card-interactive" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Badge tone={hasProof ? 'accent' : 'neutral'}>{hasProof ? 'Proof attached' : 'Self-published'}</Badge>
                    {item.occurred_on && (
                      <span className="mono text-muted" style={{ fontSize: 11.5 }}>
                        {formatCalendarDate(item.occurred_on)}
                      </span>
                    )}
                  </div>
                  <h3 style={{ margin: 0 }}>{item.title}</h3>
                  {item.details && <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>{item.details}</p>}
                  <div className="achievement-meta" style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <span>
                      {author ? (
                        <>
                          by <Link to={`/members/${author.slug}`} className="text-link" style={{ fontSize: 12 }}>{author.display_name}</Link>
                        </>
                      ) : 'Community member'}
                    </span>
                    {hasProof && (
                      <a href={item.evidence_url!} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12 }}>
                        View proof ↗
                      </a>
                    )}
                  </div>
                </article>
              </StaggerItem>
            )
          })}
        </StaggerGroup>
      )}
    </section>
  )
}

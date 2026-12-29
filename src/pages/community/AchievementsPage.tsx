import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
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

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Community milestones"
        title="Celebrate real progress."
        description="Awards, certificates, hackathon finishes, and project milestones shared by members. Evidence links stay transparent — Next Wave only marks credentials verified when reviewed."
        tone="amber"
        stats={[
          { value: isLoading ? '—' : achievements.length, label: 'milestones shared' },
          { value: isLoading ? '—' : profiles.length, label: 'builders' },
        ]}
        actions={
          <Link to="/profile/edit#achievements" className="button button-primary button-sm">
            + Share a milestone
          </Link>
        }
      />

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to view community achievements"
          description="Add your Supabase URL and publishable key to .env.local to load published milestones."
        />
      ) : error ? (
        <EmptyState title="Could not load achievements" description={error} variant="error" />
      ) : isLoading ? (
        <div className="grid-2">
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
        </div>
      ) : achievements.length === 0 ? (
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
        <div className="grid-2">
          {achievements.map((item) => {
            const author = profilesById.get(item.user_id)
            return (
              <article key={item.id} className="achievement-card">
                <h3>{item.title}</h3>
                {item.details && <p>{item.details}</p>}
                <div className="achievement-meta">
                  <span>
                    {author ? (
                      <>
                        by <Link to={`/members/${author.slug}`} className="text-link" style={{ fontSize: 12 }}>{author.display_name}</Link>
                      </>
                    ) : 'Community member'}
                    {item.occurred_on ? ` · ${formatCalendarDate(item.occurred_on)}` : ''}
                  </span>
                  {isSafeHttpUrl(item.evidence_url) && (
                    <a href={item.evidence_url} target="_blank" rel="noreferrer" className="text-link" style={{ fontSize: 12 }}>
                      Proof ↗
                    </a>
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

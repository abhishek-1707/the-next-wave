import { useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { getBackendErrorMessage } from '../../lib/errorMessage'

type ActivityItem = { created_at: string }
type ActivityCounts = {
  totalProjects: number
  totalAchievements: number
  recentProjects: number
  recentAchievements: number
  previousProjects: number
  previousAchievements: number
}

const emptyCounts: ActivityCounts = {
  totalProjects: 0,
  totalAchievements: 0,
  recentProjects: 0,
  recentAchievements: 0,
  previousProjects: 0,
  previousAchievements: 0,
}

function addMonths(date: Date, months: number) {
  const result = new Date(date)
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

function countSince(items: ActivityItem[], start: number, end: number) {
  return items.filter((item) => {
    const time = new Date(item.created_at).getTime()
    return time >= start && time < end
  }).length
}

function changeLabel(current: number, previous: number) {
  const difference = current - previous
  if (difference > 0) return `+${difference} vs previous 30 days`
  if (difference < 0) return `${Math.abs(difference)} fewer vs previous 30 days`
  return 'Same as previous 30 days'
}

type ProgressWidgetProps = { user: User }

const MAX_TIMEOUT_MS = 2_147_483_647 // 32-bit signed int max (~24.85 days)

export default function ProgressWidget({ user }: ProgressWidgetProps) {
  const createdAtIso = user.created_at
  const firstReviewMs = useMemo(() => addMonths(new Date(createdAtIso), 1).getTime(), [createdAtIso])
  const comparisonAvailableMs = useMemo(() => addMonths(new Date(createdAtIso), 2).getTime(), [createdAtIso])
  const [clock, setClock] = useState(() => Date.now())
  const isUnlocked = clock >= firstReviewMs
  const hasComparison = clock >= comparisonAvailableMs
  const [counts, setCounts] = useState<ActivityCounts>(emptyCounts)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (hasComparison) return
    const nextMilestone = isUnlocked ? comparisonAvailableMs : firstReviewMs
    const remaining = nextMilestone - Date.now() + 250
    const delay = Math.min(MAX_TIMEOUT_MS, Math.max(250, remaining))
    const timer = window.setTimeout(() => setClock(Date.now()), delay)
    return () => window.clearTimeout(timer)
  }, [clock, comparisonAvailableMs, firstReviewMs, hasComparison, isUnlocked])

  useEffect(() => {
    if (!isUnlocked) return
    if (!supabase) {
      setError('Progress tracking is not connected yet.')
      return
    }
    const client = supabase
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([
      client.from('projects').select('created_at').eq('user_id', user.id),
      client.from('achievements').select('created_at').eq('user_id', user.id),
    ])
      .then(([projectResult, achievementResult]) => {
        if (projectResult.error) throw projectResult.error
        if (achievementResult.error) throw achievementResult.error

        const projects = projectResult.data ?? []
        const achievements = achievementResult.data ?? []
        const now = Date.now()
        const recentStart = now - 30 * 24 * 60 * 60 * 1000
        const previousStart = now - 60 * 24 * 60 * 60 * 1000

        if (active) {
          setCounts({
            totalProjects: projects.length,
            totalAchievements: achievements.length,
            recentProjects: countSince(projects, recentStart, now),
            recentAchievements: countSince(achievements, recentStart, now),
            previousProjects: hasComparison ? countSince(projects, previousStart, recentStart) : 0,
            previousAchievements: hasComparison ? countSince(achievements, previousStart, recentStart) : 0,
          })
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Your progress could not load right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [hasComparison, isUnlocked, user.id])

  return (
    <div data-glass="" className="progress-card" id="dashboard">
      <div>
        <p className="eyebrow eyebrow-amber" style={{ marginBottom: 6 }}>Personal growth</p>
        <h3 style={{ margin: 0, fontSize: 19 }}>Your building activity</h3>
      </div>

      {!isUnlocked ? (
        <div role="status">
          <p className="text-muted" style={{ fontSize: 13.5, margin: 0 }}>
            Monthly comparison unlocks{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {new Date(firstReviewMs).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
            </strong>
            . Keep adding projects and milestones — your first snapshot appears after one month.
          </p>
        </div>
      ) : (
        <>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {isLoading ? (
            <p className="text-muted" role="status" style={{ fontSize: 13 }}>Loading your progress…</p>
          ) : (
            <>
              <div className="progress-metrics">
                <div className="progress-metric">
                  <span>PROJECTS</span>
                  <strong>{counts.totalProjects}</strong>
                  <p>{counts.recentProjects} in last 30d</p>
                </div>
                <div className="progress-metric">
                  <span>ACHIEVEMENTS</span>
                  <strong>{counts.totalAchievements}</strong>
                  <p>{counts.recentAchievements} in last 30d</p>
                </div>
              </div>

              <div className="progress-row">
                <div className="progress-row-head">
                  <span>Recent projects</span>
                  <strong>{counts.recentProjects}</strong>
                </div>
                <div className="progress-track">
                  <i style={{ width: `${Math.min(100, counts.recentProjects * 18)}%` }} />
                </div>
                {hasComparison && <small className="text-muted">{changeLabel(counts.recentProjects, counts.previousProjects)}</small>}
              </div>

              <div className="progress-row">
                <div className="progress-row-head">
                  <span>Recent achievements</span>
                  <strong>{counts.recentAchievements}</strong>
                </div>
                <div className="progress-track">
                  <i style={{ width: `${Math.min(100, counts.recentAchievements * 18)}%` }} />
                </div>
                {hasComparison && <small className="text-muted">{changeLabel(counts.recentAchievements, counts.previousAchievements)}</small>}
              </div>

              {!hasComparison && (
                <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>
                  First-month snapshot. Month-over-month comparison starts after month two.
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

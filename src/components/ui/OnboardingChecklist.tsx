import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { fetchMyCommunityIds } from '../../lib/communityFeedApi'
import { fetchMyEventRsvps, fetchMyLearningProgress } from '../../lib/hubsApi'
import type { PublicProfile } from '../../lib/types'
import { supabaseIsConfigured } from '../../lib/supabase'

const DISMISS_KEY = 'nextwave_onboarding_dismissed_v1'

type OnboardingChecklistProps = {
  user: User
  profile?: PublicProfile
  hasProject: boolean
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export default function OnboardingChecklist({ user, profile, hasProject }: OnboardingChecklistProps) {
  const [dismissed, setDismissed] = useState(readDismissed)
  const [joinedTopic, setJoinedTopic] = useState(false)
  const [engagedHub, setEngagedHub] = useState(false)
  const [checkedRemote, setCheckedRemote] = useState(!supabaseIsConfigured)
  const userId = user.id

  useEffect(() => {
    if (!supabaseIsConfigured || dismissed) return
    let active = true

    Promise.all([
      fetchMyCommunityIds(userId).catch(() => new Set<string>()),
      fetchMyLearningProgress(userId).catch(() => new Map()),
      fetchMyEventRsvps(userId).catch(() => new Map()),
    ])
      .then(([communityIds, learningMap, rsvpMap]) => {
        if (!active) return
        setJoinedTopic(communityIds.size > 0)
        setEngagedHub(learningMap.size > 0 || rsvpMap.size > 0)
      })
      .finally(() => {
        if (active) setCheckedRemote(true)
      })

    return () => { active = false }
  }, [userId, dismissed])

  const steps = [
    {
      id: 'profile',
      done: Boolean(profile && profile.display_name.trim() && profile.headline.trim()),
      label: 'Complete your member profile',
      detail: 'Add your display name, headline, and skills so peers know what you build.',
      to: '/profile/edit',
      cta: 'Edit profile →',
    },
    {
      id: 'avatar',
      done: Boolean(profile?.avatar_url),
      label: 'Upload a profile photo',
      detail: 'Optional, but helps teammates recognize you across projects and discussions.',
      to: '/profile/edit',
      cta: 'Add photo →',
    },
    {
      id: 'project',
      done: hasProject,
      label: 'Share your first project',
      detail: 'Upload a cover image, describe what you built, and credit teammates.',
      to: '/profile/edit#projects',
      cta: 'Add project →',
    },
    {
      id: 'community',
      done: joinedTopic,
      label: 'Join a topic space',
      detail: 'Pick an area like Web Dev, AI/ML, or Open Source in the community feed.',
      to: '/community',
      cta: 'Browse spaces →',
    },
    {
      id: 'hub',
      done: engagedHub,
      label: 'Save a resource or RSVP to an event',
      detail: 'Track a roadmap guide in /learn or RSVP to an upcoming sprint.',
      to: '/learn',
      cta: 'Open /learn →',
    },
  ]

  const completedCount = steps.filter((s) => s.done).length
  const allDone = checkedRemote && completedCount === steps.length

  if (dismissed || allDone) return null

  function handleDismiss() {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  return (
    <section
      data-glass=""
      className="card"
      aria-label="Getting started checklist"
      style={{ display: 'grid', gap: 14, borderColor: 'var(--wave-border)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>Getting started</p>
          <h2 style={{ fontSize: 20, margin: 0 }}>
            Set up your Next Wave presence ({completedCount}/{steps.length})
          </h2>
        </div>
        <button type="button" className="button button-ghost button-sm" onClick={handleDismiss}>
          Dismiss
        </button>
      </div>

      <div
        aria-hidden="true"
        style={{
          height: 6,
          borderRadius: 999,
          background: 'var(--bg-elevated)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.round((completedCount / steps.length) * 100)}%`,
            background: 'var(--wave-gradient)',
            transition: 'width 0.2s ease',
          }}
        />
      </div>

      <div style={{ display: 'grid', gap: 8 }}>
        {steps.map((step) => (
          <div
            key={step.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: step.done ? 'var(--status-success-soft)' : 'var(--bg-elevated)',
            }}
          >
            <div style={{ display: 'grid', gap: 2 }}>
              <strong style={{ fontSize: 14, color: step.done ? 'var(--text-secondary)' : 'var(--text-primary)' }}>
                {step.done ? '✓ ' : '○ '}
                {step.label}
              </strong>
              <span className="text-muted" style={{ fontSize: 12.5 }}>{step.detail}</span>
            </div>
            {!step.done && (
              <Link to={step.to} className="button button-secondary button-sm">
                {step.cta}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

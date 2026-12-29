import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { AnimatePresence, motion } from 'motion/react'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import { useToast } from '../../components/ui/Toast'
import { DURATION, EASE_SMOOTH } from '../../components/motion/presets'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'
import {
  DEFAULT_NOTIFICATION_PREFS,
  deleteNotification,
  fetchMyNotifications,
  fetchNotificationPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPreferences,
  type NotificationKind,
  type NotificationPreferences,
  type NotificationRow,
} from '../../lib/trustAdminApi'

type NotificationsPageProps = {
  user: User | null
}

const KIND_LABELS: Record<NotificationKind, { label: string; className: string }> = {
  join_request: { label: 'Collab request', className: 'tag tag-amber' },
  join_decision: { label: 'Team update', className: 'tag tag-green' },
  connection: { label: 'Connection', className: 'tag tag-cyan' },
  comment_reply: { label: 'Reply', className: 'tag' },
  verification: { label: 'Verification', className: 'tag tag-green' },
  mentorship: { label: 'Mentorship', className: 'tag tag-cyan' },
  organization: { label: 'Organization', className: 'tag tag-amber' },
  system: { label: 'System', className: 'tag tag-terracotta' },
}

const PREF_ITEMS: { key: keyof NotificationPreferences; label: string; hint: string }[] = [
  { key: 'join_requests', label: 'Project join requests', hint: 'When someone asks to join your team or responds.' },
  { key: 'connections', label: 'Connection requests', hint: 'When members want to connect with you.' },
  { key: 'replies', label: 'Discussion replies', hint: 'When someone replies to your posts or comments.' },
  { key: 'verification', label: 'Verification updates', hint: 'Status updates from community reviewers.' },
  { key: 'events', label: 'Events & announcements', hint: 'Upcoming hackathons and community sessions.' },
]

function safeInternalHref(href: string | null | undefined): string {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return '/app/home'
  return href
}

export default function NotificationsPage({ user }: NotificationsPageProps) {
  const { pushToast } = useToast()
  const [items, setItems] = useState<NotificationRow[]>([])
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFS)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [isSavingPrefs, setIsSavingPrefs] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const userId = user?.id

  useEffect(() => {
    if (!userId || !supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([fetchMyNotifications(userId), fetchNotificationPreferences(userId)])
      .then(([notifs, savedPrefs]) => {
        if (!active) return
        setItems(notifs)
        setPrefs(savedPrefs)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load notifications right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [userId])

  if (!user) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Sign in to view notifications"
          description="Track replies, collaboration requests, connections, and verification updates."
          action={<Link to="/signin" className="button button-primary button-sm" style={{ marginTop: 8 }}>Sign in →</Link>}
        />
      </section>
    )
  }

  const unreadCount = items.filter((n) => !n.is_read).length
  const visibleItems = filter === 'unread' ? items.filter((n) => !n.is_read) : items

  async function handleMarkRead(id: string) {
    if (!user) return
    setBusyId(id)
    setError('')
    setNotice('')
    try {
      await markNotificationRead(id, user.id)
      setItems((prev) => prev.map((row) => (row.id === id ? { ...row, is_read: true } : row)))
      window.dispatchEvent(new CustomEvent('nextwave:notifications-changed'))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update notification.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleMarkAllRead() {
    if (!user || unreadCount === 0) return
    setBusyId('all')
    setError('')
    setNotice('')
    try {
      await markAllNotificationsRead(user.id)
      setItems((prev) => prev.map((row) => ({ ...row, is_read: true })))
      setNotice('All notifications marked as read.')
      pushToast('All notifications marked as read', 'success')
      window.dispatchEvent(new CustomEvent('nextwave:notifications-changed'))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not mark notifications as read.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    if (!user) return
    setBusyId(id)
    setError('')
    setNotice('')
    try {
      await deleteNotification(id, user.id)
      setItems((prev) => prev.filter((row) => row.id !== id))
      pushToast('Notification removed', 'info')
      window.dispatchEvent(new CustomEvent('nextwave:notifications-changed'))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not remove notification.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleTogglePref(key: keyof NotificationPreferences) {
    if (!user) return
    const previous = prefs
    const next = { ...previous, [key]: !previous[key] }
    setPrefs((curr) => ({ ...curr, [key]: next[key] }))
    setIsSavingPrefs(true)
    setError('')
    setNotice('')
    try {
      await saveNotificationPreferences(user.id, next)
      setNotice('Notification preferences saved.')
      pushToast('Preferences saved', 'success')
    } catch (caught) {
      setPrefs((curr) => ({ ...curr, [key]: previous[key] }))
      setError(getBackendErrorMessage(caught, 'Could not save preferences.'))
    } finally {
      setIsSavingPrefs(false)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Member inbox"
        title={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
        description="Stay on top of replies, team requests, connections, and verification decisions."
        tone="cyan"
        stats={[
          { value: items.length, label: 'Total alerts' },
          { value: unreadCount, label: 'Unread' },
          { value: items.length - unreadCount, label: 'Read' },
        ]}
        actions={(
          <>
            <button
              type="button"
              className="button button-secondary button-sm"
              disabled={unreadCount === 0 || busyId === 'all'}
              onClick={() => { void handleMarkAllRead() }}
            >
              Mark all read
            </button>
            <Link to="/app/home" className="button button-ghost button-sm">Back to home</Link>
          </>
        )}
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <div className="community-layout">
        <aside className="community-sidebar">
          <p className="eyebrow" style={{ margin: 0 }}>Preferences</p>
          <p className="text-muted" style={{ fontSize: 12.5, margin: 0 }}>
            Saved to your account. Used as delivery controls as email alerts roll out.
          </p>
          <div style={{ display: 'grid', gap: 10, marginTop: 4 }}>
            {PREF_ITEMS.map((item) => (
              <label
                key={item.key}
                className="nw-switch"
                style={{
                  alignItems: 'flex-start',
                  cursor: isSavingPrefs ? 'wait' : 'pointer',
                  fontSize: 13,
                }}
              >
                <input
                  type="checkbox"
                  checked={prefs[item.key]}
                  disabled={isSavingPrefs}
                  onChange={() => { void handleTogglePref(item.key) }}
                  style={{ marginTop: 2 }}
                />
                <span style={{ display: 'grid', gap: 2 }}>
                  <strong style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{item.label}</strong>
                  <span className="text-muted" style={{ fontSize: 12 }}>{item.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </aside>

        <div>
          <div style={{ marginBottom: 16 }}>
            <Tabs
              ariaLabel="Filter notifications"
              value={filter}
              onChange={setFilter}
              items={[
                { value: 'all', label: 'All', count: items.length },
                { value: 'unread', label: 'Unread', count: unreadCount },
              ]}
            />
          </div>

          {!supabaseIsConfigured ? (
            <EmptyState
              title="Connect Supabase to load notifications"
              description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local."
            />
          ) : isLoading ? (
            <div style={{ display: 'grid', gap: 12 }}>
              <Skeleton variant="row" count={3} />
            </div>
          ) : visibleItems.length === 0 ? (
            <EmptyState
              title={filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
              description={
                filter === 'unread'
                  ? 'Every notification has been read.'
                  : 'Activity from replies, connections, and team requests will appear here.'
              }
            />
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <AnimatePresence initial={false}>
              {visibleItems.map((item) => {
                const badge = KIND_LABELS[item.kind] ?? KIND_LABELS.system
                const href = safeInternalHref(item.href)
                const isBusy = busyId === item.id

                return (
                  <motion.article
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20, transition: { duration: DURATION.fast } }}
                    transition={{ duration: DURATION.med, ease: EASE_SMOOTH }}
                    className="nw-card"
                    style={{
                      display: 'grid',
                      gap: 10,
                      borderColor: item.is_read ? 'var(--border)' : 'var(--border-accent)',
                      background: item.is_read ? 'var(--bg-surface)' : 'var(--accent-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={badge.className}>{badge.label}</span>
                        {!item.is_read && <span className="tag tag-amber">Unread</span>}
                      </div>
                      <span className="text-muted" style={{ fontSize: 12 }}>
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gap: 4 }}>
                      <h3 style={{ fontSize: 17, margin: 0 }}>{item.title}</h3>
                      {item.body && <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{item.body}</p>}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <Link
                        to={href}
                        className="button button-primary button-sm"
                        onClick={() => {
                          if (!item.is_read) void handleMarkRead(item.id)
                        }}
                      >
                        Open →
                      </Link>
                      {!item.is_read && (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          disabled={isBusy}
                          onClick={() => { void handleMarkRead(item.id) }}
                        >
                          Mark read
                        </button>
                      )}
                      <button
                        type="button"
                        className="button button-ghost button-sm"
                        disabled={isBusy}
                        onClick={() => { void handleDelete(item.id) }}
                      >
                        Remove
                      </button>
                    </div>
                  </motion.article>
                )
              })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

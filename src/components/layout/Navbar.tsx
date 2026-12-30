import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { User } from '@supabase/supabase-js'
import BrandLogo from './BrandLogo'
import GlobalSearch from './GlobalSearch'
import { GlassDropdown, GlassNavigation, GlassTooltip } from '../glass'
import ThemeToggle from '../ui/ThemeToggle'
import { DURATION, EASE_SMOOTH, SPRING_SNAPPY } from '../motion/presets'
import { supabase } from '../../lib/supabase'
import { checkMyRoles, fetchUnreadNotificationCount } from '../../lib/trustAdminApi'

type NavbarProps = {
  user: User | null
}

const publicLinks = [
  { to: '/community', label: 'Community' },
  { to: '/members', label: 'Members' },
  { to: '/projects', label: 'Projects' },
  { to: '/events', label: 'Events' },
  { to: '/learn', label: 'Learn' },
]

const memberLinks = [
  { to: '/app/home', label: 'Home' },
  { to: '/community', label: 'Community' },
  { to: '/members', label: 'Members' },
  { to: '/projects', label: 'Projects' },
  { to: '/events', label: 'Events' },
  { to: '/learn', label: 'Learn' },
]

export default function Navbar({ user }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [canModerate, setCanModerate] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const links = user ? memberLinks : publicLinks
  const userId = user?.id

  useEffect(() => {
    if (!userId) {
      setCanModerate(false)
      setUnreadCount(0)
      return
    }
    const uid = userId
    let active = true
    function refreshUnread() {
      fetchUnreadNotificationCount(uid)
        .then((count) => { if (active) setUnreadCount(count) })
        .catch(() => { /* keep previous count on transient error */ })
    }
    Promise.all([
      checkMyRoles(uid).catch(() => ({ roles: [], isAdmin: false, isModerator: false })),
      fetchUnreadNotificationCount(uid).catch(() => 0),
    ]).then(([summary, unread]) => {
      if (!active) return
      setCanModerate(summary.isModerator)
      setUnreadCount(unread)
    })
    window.addEventListener('nextwave:notifications-changed', refreshUnread)
    return () => {
      active = false
      window.removeEventListener('nextwave:notifications-changed', refreshUnread)
    }
  }, [userId])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    function handleOpenSearch() {
      setSearchOpen(true)
    }
    window.addEventListener('keydown', handleShortcut)
    window.addEventListener('nextwave:open-search', handleOpenSearch)
    return () => {
      window.removeEventListener('keydown', handleShortcut)
      window.removeEventListener('nextwave:open-search', handleOpenSearch)
    }
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  async function handleSignOut() {
    setMenuOpen(false)
    setMobileOpen(false)
    await supabase?.auth.signOut()
    navigate('/')
  }

  const initial = user?.email?.charAt(0).toUpperCase() || 'M'

  return (
    <>
      <GlassNavigation className="topbar">
        <div className="wrap topbar-inner">
          <Link to="/" aria-label="The Next Wave home" onClick={() => setMobileOpen(false)}>
            <BrandLogo variant="compact" />
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map((item) => {
              const isMatch = pathname === item.to || (item.to !== '/' && pathname.startsWith(`${item.to}/`))
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={() => (isMatch ? 'active' : undefined)}
                  style={{ position: 'relative' }}
                >
                  {isMatch && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'var(--radius-pill)',
                        background: 'var(--accent-soft)',
                        border: '1px solid var(--border-accent)',
                        zIndex: -1,
                      }}
                    />
                  )}
                  {item.label}
                </NavLink>
              )
            })}
          </nav>

          <div className="topbar-actions">
            <GlassTooltip content="Search everywhere (Ctrl+K)" side="bottom">
              <button
                type="button"
                data-glass=""
                className="search-trigger-btn"
                onClick={() => setSearchOpen(true)}
                aria-label="Open global search (Ctrl+K)"
              >
                <span>Search</span>
                <kbd>Ctrl K</kbd>
              </button>
            </GlassTooltip>

            <GlassTooltip content="Switch theme" side="bottom">
              <ThemeToggle />
            </GlassTooltip>

            {user ? (
              <GlassDropdown
                isOpen={menuOpen}
                onOpenChange={setMenuOpen}
                align="end"
                ariaLabel="Account menu"
                trigger={
                  <button
                    type="button"
                    data-glass=""
                    className="account-trigger"
                    onClick={() => setMenuOpen((open) => !open)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <span className="account-avatar" aria-hidden="true">{initial}</span>
                    <span>
                      Account
                      {unreadCount > 0 && (
                        <>
                          <span aria-hidden="true">{` · ${unreadCount}`}</span>
                          <span className="sr-only">{`, ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}</span>
                        </>
                      )}
                    </span>
                  </button>
                }
              >
                <Link to="/app/home" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Member home</Link>
                <Link to="/app/saved" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Saved items</Link>
                <Link to="/app/notifications" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>
                  Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
                </Link>
                <Link to="/app/verification" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Verification</Link>
                <Link to="/profile/edit" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Edit profile &amp; projects</Link>
                <Link to="/collaborate" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Collaborate</Link>
                {canModerate && (
                  <>
                    <div className="nw-glass-dropdown-divider" role="separator" />
                    <Link to="/admin" role="menuitem" className="nw-glass-dropdown-item" onClick={() => setMenuOpen(false)}>Admin console</Link>
                  </>
                )}
                <div className="nw-glass-dropdown-divider" role="separator" />
                <button
                  type="button"
                  className="nw-glass-dropdown-item nw-glass-dropdown-item-danger"
                  role="menuitem"
                  onClick={() => { void handleSignOut() }}
                >
                  Sign out
                </button>
              </GlassDropdown>
            ) : (
              <>
                <Link to="/signin" data-glass="" className="nw-glass-btn nw-glass-btn-ghost nw-glass-btn-sm">Sign in</Link>
                <Link to="/signup" data-glass="" className="nw-glass-btn nw-glass-btn-primary nw-glass-btn-sm">Join</Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-nav-drawer"
              className="mobile-drawer open"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: DURATION.med, ease: EASE_SMOOTH }}
              style={{ overflow: 'hidden' }}
            >
              <nav className="mobile-drawer-links" aria-label="Mobile navigation">
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  style={{ justifyContent: 'flex-start', marginBottom: 6 }}
                  onClick={() => { setMobileOpen(false); setSearchOpen(true) }}
                >
                  Search community…
                </button>
                {links.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => (isActive ? 'active' : undefined)}
                  >
                    {item.label}
                  </NavLink>
                ))}
                {!user && (
                  <NavLink to="/achievements" onClick={() => setMobileOpen(false)}>
                    Achievements
                  </NavLink>
                )}
                {user && (
                  <>
                    <NavLink to="/app/saved" onClick={() => setMobileOpen(false)}>
                      Saved items
                    </NavLink>
                    <NavLink to="/app/notifications" onClick={() => setMobileOpen(false)}>
                      Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
                    </NavLink>
                    <NavLink to="/app/verification" onClick={() => setMobileOpen(false)}>
                      Verification
                    </NavLink>
                    {canModerate && (
                      <NavLink to="/admin" onClick={() => setMobileOpen(false)}>
                        Admin console
                      </NavLink>
                    )}
                  </>
                )}
                <NavLink to="/collaborate" onClick={() => setMobileOpen(false)}>
                  Collaborate
                </NavLink>
              </nav>

              <div className="mobile-drawer-actions">
                <ThemeToggle showLabel />
                {user ? (
                  <>
                    <Link to="/profile/edit" className="button button-primary button-sm" onClick={() => setMobileOpen(false)}>
                      Edit profile
                    </Link>
                    <button type="button" className="button button-ghost button-sm" onClick={() => { void handleSignOut() }}>
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/signin" className="button button-ghost button-sm" onClick={() => setMobileOpen(false)}>
                      Sign in
                    </Link>
                    <Link to="/signup" className="button button-primary button-sm" onClick={() => setMobileOpen(false)}>
                      Join community
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </GlassNavigation>

      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}

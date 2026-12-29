import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import type { User } from '@supabase/supabase-js'
import BrandLogo from './BrandLogo'
import GlobalSearch from './GlobalSearch'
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
  const menuRef = useRef<HTMLDivElement>(null)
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
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((open) => !open)
      } else if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleShortcut)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleShortcut)
    }
  }, [])

  async function handleSignOut() {
    setMenuOpen(false)
    setMobileOpen(false)
    await supabase?.auth.signOut()
    navigate('/')
  }

  const initial = user?.email?.charAt(0).toUpperCase() || 'M'

  return (
    <>
      <header className="topbar">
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
            <button
              type="button"
              className="search-trigger-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Open global search (Ctrl+K)"
            >
              <span>Search</span>
              <kbd>Ctrl K</kbd>
            </button>

            <ThemeToggle />

            {user ? (
              <div className="account-menu" ref={menuRef}>
                <button
                  type="button"
                  className="account-trigger"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <span className="account-avatar" aria-hidden="true">{initial}</span>
                  <span>Account{unreadCount > 0 ? ` · ${unreadCount}` : ''}</span>
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      className="account-dropdown"
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: DURATION.fast, ease: EASE_SMOOTH }}
                    >
                      <Link to="/app/home" role="menuitem" onClick={() => setMenuOpen(false)}>Member home</Link>
                      <Link to="/app/saved" role="menuitem" onClick={() => setMenuOpen(false)}>Saved items</Link>
                      <Link to="/app/notifications" role="menuitem" onClick={() => setMenuOpen(false)}>
                        Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
                      </Link>
                      <Link to="/app/verification" role="menuitem" onClick={() => setMenuOpen(false)}>Verification</Link>
                      <Link to="/profile/edit" role="menuitem" onClick={() => setMenuOpen(false)}>Edit profile &amp; projects</Link>
                      <Link to="/collaborate" role="menuitem" onClick={() => setMenuOpen(false)}>Collaborate</Link>
                      {canModerate && (
                        <>
                          <div className="menu-divider" />
                          <Link to="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>Admin console</Link>
                        </>
                      )}
                      <div className="menu-divider" />
                      <button type="button" className="signout-btn" role="menuitem" onClick={() => { void handleSignOut() }}>
                        Sign out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link to="/signin" className="button button-ghost button-sm">Sign in</Link>
                <Link to="/signup" className="button button-primary button-sm">Join</Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              className="mobile-drawer open"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: DURATION.med, ease: EASE_SMOOTH }}
              style={{ overflow: 'hidden' }}
            >
              <div className="mobile-drawer-links">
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
              </div>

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
      </header>

      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}

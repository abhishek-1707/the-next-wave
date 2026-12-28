import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import BrandLogo from './BrandLogo'
import { supabase } from '../../lib/supabase'

type NavbarProps = {
  user: User | null
}

const publicLinks = [
  { to: '/members', label: 'Members' },
  { to: '/projects', label: 'Projects' },
  { to: '/events', label: 'Events' },
  { to: '/learn', label: 'Learn' },
  { to: '/about', label: 'About' },
]

const memberLinks = [
  { to: '/app/home', label: 'Home' },
  { to: '/members', label: 'Members' },
  { to: '/projects', label: 'Projects' },
  { to: '/events', label: 'Events' },
  { to: '/learn', label: 'Learn' },
  { to: '/achievements', label: 'Achievements' },
]

export default function Navbar({ user }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const links = user ? memberLinks : publicLinks

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function handleSignOut() {
    setMenuOpen(false)
    setMobileOpen(false)
    await supabase?.auth.signOut()
    navigate('/')
  }

  const initial = user?.email?.charAt(0).toUpperCase() || 'M'

  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <Link to="/" aria-label="The Next Wave home" onClick={() => setMobileOpen(false)}>
          <BrandLogo variant="compact" />
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'active' : undefined)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="topbar-actions">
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
                <span>Account</span>
              </button>
              {menuOpen && (
                <div className="account-dropdown" role="menu">
                  <Link to="/app/home" role="menuitem" onClick={() => setMenuOpen(false)}>Member home</Link>
                  <Link to="/profile/edit" role="menuitem" onClick={() => setMenuOpen(false)}>Edit profile &amp; projects</Link>
                  <Link to="/collaborate" role="menuitem" onClick={() => setMenuOpen(false)}>Collaborate</Link>
                  <div className="menu-divider" />
                  <button type="button" className="signout-btn" role="menuitem" onClick={() => { void handleSignOut() }}>
                    Sign out
                  </button>
                </div>
              )}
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

      <div className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
        <div className="mobile-drawer-links">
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
          <NavLink to="/collaborate" onClick={() => setMobileOpen(false)}>
            Collaborate
          </NavLink>
        </div>

        <div className="mobile-drawer-actions">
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
      </div>
    </header>
  )
}

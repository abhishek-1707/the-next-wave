import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import AuthPanel from './features/auth/AuthPanel'
import PortfolioBuilder from './features/profile-editor/PortfolioBuilder'
import HomePage from './pages/public/HomePage'
import MembersPage from './pages/community/MembersPage'
import ProfilePage from './pages/community/ProfilePage'
import ProjectsPage from './pages/community/ProjectsPage'
import ProjectDetailPage from './pages/community/ProjectDetailPage'
import AchievementsPage from './pages/community/AchievementsPage'
import EventsPage from './pages/hubs/EventsPage'
import LearnPage from './pages/hubs/LearnPage'
import AboutPage from './pages/public/AboutPage'
import CollaboratePage from './pages/public/CollaboratePage'
import AppHomePage from './pages/member/AppHomePage'
import { GuidelinesPage, PrivacyPage, TermsPage } from './pages/public/LegalPages'
import { supabase } from './lib/supabase'

const LEGACY_HASH_MAP: Record<string, string> = {
  home: '/',
  search: '/members',
  projects: '/projects',
  achievements: '/achievements',
  hackathons: '/events',
  dsa: '/learn',
  dashboard: '/app/home',
}

function ScrollAndLegacyRedirect() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (hash.startsWith('#/')) {
      const slug = hash.replace(/^#\/?/, '').split('/')[0]
      const target = LEGACY_HASH_MAP[slug]
      if (target) {
        navigate(target, { replace: true })
        return
      }
    }

    if (hash && !hash.startsWith('#/')) {
      const id = hash.slice(1)
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
      return
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [hash, navigate, pathname])

  return null
}

function AppRoutes({ user, isRecovery }: { user: User | null; isRecovery: boolean }) {
  const navigate = useNavigate()

  useEffect(() => {
    if (isRecovery) {
      navigate('/reset-password', { replace: true })
    }
  }, [isRecovery, navigate])

  return (
    <div className="app-shell">
      <ScrollAndLegacyRedirect />
      <Navbar user={user} />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/members/:slug" element={<ProfilePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/achievements" element={<AchievementsPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/collaborate" element={<CollaboratePage />} />
          <Route path="/guidelines" element={<GuidelinesPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />

          <Route path="/signin" element={<AuthPanel key="sign-in" initialMode="sign-in" />} />
          <Route path="/signup" element={<AuthPanel key="sign-up" initialMode="sign-up" />} />
          <Route path="/reset-password" element={<AuthPanel key="update-password" initialMode="update-password" />} />

          <Route path="/app/home" element={<AppHomePage user={user} />} />
          <Route path="/dashboard" element={<Navigate to="/app/home" replace />} />
          <Route path="/profile/edit" element={<PortfolioBuilder user={user} />} />
          <Route path="/portfolio-builder" element={<Navigate to="/profile/edit" replace />} />
          <Route path="/search" element={<Navigate to="/members" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    if (!supabase) return

    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUser(data.session?.user ?? null)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true)
      } else if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') {
        setIsRecovery(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  return (
    <BrowserRouter>
      <AppRoutes user={user} isRecovery={isRecovery} />
    </BrowserRouter>
  )
}

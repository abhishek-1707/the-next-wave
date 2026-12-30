import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import type { User } from '@supabase/supabase-js'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import { AsciiEnvironment, GlassSvgFilters, PointerGlassProvider } from './components/glass'
import ErrorBoundary from './components/ui/ErrorBoundary'
import EmptyState from './components/ui/EmptyState'
import { ToastProvider } from './components/ui/Toast'
import HomePage from './pages/public/HomePage'
import { supabase } from './lib/supabase'

// Route-level code splitting keeps initial mobile bundle lean.
const AuthPanel = lazy(() => import('./features/auth/AuthPanel'))
const PortfolioBuilder = lazy(() => import('./features/profile-editor/PortfolioBuilder'))
const MembersPage = lazy(() => import('./pages/community/MembersPage'))
const ProfilePage = lazy(() => import('./pages/community/ProfilePage'))
const ProjectsPage = lazy(() => import('./pages/community/ProjectsPage'))
const ProjectDetailPage = lazy(() => import('./pages/community/ProjectDetailPage'))
const AchievementsPage = lazy(() => import('./pages/community/AchievementsPage'))
const EventsPage = lazy(() => import('./pages/hubs/EventsPage'))
const LearnPage = lazy(() => import('./pages/hubs/LearnPage'))
const MentorshipPage = lazy(() => import('./pages/hubs/MentorshipPage'))
const OpportunitiesPage = lazy(() => import('./pages/hubs/OpportunitiesPage'))
const OrganizationsPage = lazy(() => import('./pages/community/OrganizationsPage'))
const CommunityPage = lazy(() => import('./pages/community/CommunityPage'))
const PostDetailPage = lazy(() => import('./pages/community/PostDetailPage'))
const AboutPage = lazy(() => import('./pages/public/AboutPage'))
const CollaboratePage = lazy(() => import('./pages/public/CollaboratePage'))
const NotFoundPage = lazy(() => import('./pages/public/NotFoundPage'))
const AppHomePage = lazy(() => import('./pages/member/AppHomePage'))
const SavedItemsPage = lazy(() => import('./pages/member/SavedItemsPage'))
const NotificationsPage = lazy(() => import('./pages/member/NotificationsPage'))
const VerificationPage = lazy(() => import('./pages/member/VerificationPage'))
const AdminPage = lazy(() => import('./pages/admin/AdminPage'))
const GuidelinesPage = lazy(() =>
  import('./pages/public/LegalPages').then((m) => ({ default: m.GuidelinesPage })),
)
const PrivacyPage = lazy(() =>
  import('./pages/public/LegalPages').then((m) => ({ default: m.PrivacyPage })),
)
const TermsPage = lazy(() =>
  import('./pages/public/LegalPages').then((m) => ({ default: m.TermsPage })),
)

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
      const timer = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 120)
      return () => window.clearTimeout(timer)
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [hash, navigate, pathname])

  return null
}

function RouteFallback() {
  return (
    <section className="page-shell wrap">
      <EmptyState title="Loading…" description="Preparing this page." />
    </section>
  )
}

function AppRoutes({ user, isRecovery }: { user: User | null; isRecovery: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (isRecovery) {
      navigate('/reset-password', { replace: true })
    }
  }, [isRecovery, navigate])

  return (
    <PointerGlassProvider>
      <GlassSvgFilters />
      <div className="app-shell">
        <AsciiEnvironment />
        <a href="#main-content" className="skip-link">Skip to content</a>
      <ScrollAndLegacyRedirect />
      <Navbar user={user} />
      <main id="main-content" className="app-main">
        <div key={location.pathname} className="route-stage">
          <ErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/members" element={<MembersPage />} />
                <Route path="/members/:slug" element={<ProfilePage user={user} />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectDetailPage user={user} />} />
                <Route path="/achievements" element={<AchievementsPage />} />
                <Route path="/community" element={<CommunityPage user={user} />} />
                <Route path="/community/posts/:id" element={<PostDetailPage user={user} />} />
                <Route path="/community/:slug" element={<CommunityPage user={user} />} />
                <Route path="/events" element={<EventsPage user={user} />} />
                <Route path="/event" element={<Navigate to="/events" replace />} />
                <Route path="/learn" element={<LearnPage user={user} />} />
                <Route path="/mentorship" element={<MentorshipPage user={user} />} />
                <Route path="/opportunities" element={<OpportunitiesPage user={user} />} />
                <Route path="/organizations" element={<OrganizationsPage user={user} />} />
                <Route path="/organizations/:slug" element={<OrganizationsPage user={user} />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/collaborate" element={<CollaboratePage />} />
                <Route path="/guidelines" element={<GuidelinesPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />

                <Route path="/signin" element={<AuthPanel key="sign-in" initialMode="sign-in" />} />
                <Route path="/signup" element={<AuthPanel key="sign-up" initialMode="sign-up" />} />
                <Route path="/reset-password" element={<AuthPanel key="update-password" initialMode="update-password" />} />

                <Route path="/app/home" element={<AppHomePage user={user} />} />
                <Route path="/app/saved" element={<SavedItemsPage user={user} />} />
                <Route path="/app/notifications" element={<NotificationsPage user={user} />} />
                <Route path="/app/verification" element={<VerificationPage user={user} />} />
                <Route path="/admin" element={<AdminPage user={user} />} />
                <Route path="/dashboard" element={<Navigate to="/app/home" replace />} />
                <Route path="/profile/edit" element={<PortfolioBuilder user={user} />} />
                <Route path="/portfolio-builder" element={<Navigate to="/profile/edit" replace />} />
                <Route path="/search" element={<Navigate to="/members" replace />} />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </div>
        </main>
        <Footer />
      </div>
    </PointerGlassProvider>
  )
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    if (!supabase) return

    let mounted = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) setUser(data.session?.user ?? null)
      })
      .catch(() => {
        if (mounted) setUser(null)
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
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes user={user} isRecovery={isRecovery} />
          <Analytics />
          <SpeedInsights />
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  )
}

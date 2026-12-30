import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberCard from '../../components/cards/MemberCard'
import { StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import {
  fetchPublicProfiles,
  fetchPublicProjects,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

type MemberCategory = 'all' | 'verified' | 'students' | 'mentors' | 'leads'
type MemberSort = 'default' | 'projects' | 'verified'

const PAGE_SIZE = 12

export default function MembersPage() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<MemberCategory>('all')
  const [activeSkill, setActiveSkill] = useState('All')
  const [sortBy, setSortBy] = useState<MemberSort>('default')
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true

    Promise.all([fetchPublicProfiles(), fetchPublicProjects()])
      .then(([profileRows, projectRows]) => {
        if (!active) return
        setProfiles(profileRows)
        setProjects(projectRows)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load community members right now.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    setPage(1)
  }, [query, category, activeSkill, sortBy])

  const projectCountByUser = useMemo(() => {
    const counts = new Map<string, number>()
    for (const project of projects) {
      counts.set(project.user_id, (counts.get(project.user_id) ?? 0) + 1)
    }
    return counts
  }, [projects])

  const projectsByUser = useMemo(() => {
    const map = new Map<string, PublicProject[]>()
    for (const project of projects) {
      const list = map.get(project.user_id) ?? []
      list.push(project)
      map.set(project.user_id, list)
    }
    return map
  }, [projects])

  const topSkills = useMemo(() => {
    const freq = new Map<string, number>()
    for (const profile of profiles) {
      for (const skill of profile.skills ?? []) {
        const clean = skill.trim()
        if (clean) freq.set(clean, (freq.get(clean) ?? 0) + 1)
      }
    }
    return [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name)
  }, [profiles])

  const categoryCounts = useMemo(() => ({
    all: profiles.length,
    verified: profiles.filter((p) => p.verification_level && p.verification_level !== 'registered').length,
    students: profiles.filter((p) => /student|learner|beginner/i.test(p.member_role ?? '')).length,
    mentors: profiles.filter((p) => /mentor|advisor/i.test(p.member_role ?? '')).length,
    leads: profiles.filter((p) => /lead|founder|organizer|admin|core/i.test(p.member_role ?? '')).length,
  }), [profiles])

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return profiles.filter((profile) => {
      if (category === 'verified' && (!profile.verification_level || profile.verification_level === 'registered')) return false
      if (category === 'students' && !/student|learner|beginner/i.test(profile.member_role ?? '')) return false
      if (category === 'mentors' && !/mentor|advisor/i.test(profile.member_role ?? '')) return false
      if (category === 'leads' && !/lead|founder|organizer|admin|core/i.test(profile.member_role ?? '')) return false
      if (activeSkill !== 'All') {
        const hasSkill = (profile.skills ?? []).some(
          (skill) => skill.toLocaleLowerCase() === activeSkill.toLocaleLowerCase(),
        )
        if (!hasSkill) return false
      }
      if (!term) return true
      const userProjects = projectsByUser.get(profile.id) ?? []
      const haystack = [
        profile.display_name,
        profile.slug,
        profile.headline,
        profile.bio,
        profile.member_role ?? '',
        ...(profile.skills ?? []),
        ...(profile.interests ?? []),
        ...userProjects.flatMap((p) => [
          p.title,
          p.description,
          ...(p.team_members ?? []).flatMap((m) => [m.name, m.contribution]),
        ]),
      ]
        .join(' ')
        .toLocaleLowerCase()
      return haystack.includes(term)
    })
  }, [activeSkill, category, profiles, projectsByUser, query])

  const sorted = useMemo(() => {
    const copy = [...filtered]
    if (sortBy === 'projects') {
      copy.sort((a, b) => (projectCountByUser.get(b.id) ?? 0) - (projectCountByUser.get(a.id) ?? 0))
    } else if (sortBy === 'verified') {
      copy.sort((a, b) => {
        const av = a.verification_level && a.verification_level !== 'registered' ? 1 : 0
        const bv = b.verification_level && b.verification_level !== 'registered' ? 1 : 0
        return bv - av
      })
    }
    return copy
  }, [filtered, projectCountByUser, sortBy])

  const paginated = useMemo(
    () => sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sorted, page],
  )

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Community directory"
        title="Meet the builders."
        description="Find developers, designers, researchers, and mentors across the ecosystem. Search directly by name, skill, project, or teammate credit."
        variant="compact"
        stats={profiles.length > 0 ? [
          { value: profiles.length, label: 'members' },
          { value: categoryCounts.verified, label: 'verified' },
          { value: projects.length, label: 'projects' },
        ] : undefined}
        actions={
          <Link to="/profile/edit" className="button button-primary">
            + Add your profile
          </Link>
        }
      />

      {/* Open borderless search & category rail directly on the canvas */}
      <div style={{ display: 'grid', gap: 16, marginBottom: 32, minWidth: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, minWidth: 0 }}>
          <Tabs
            ariaLabel="Filter members by category"
            value={category}
            onChange={setCategory}
            items={[
              { value: 'all', label: 'All', count: profiles.length > 0 ? categoryCounts.all : undefined },
              { value: 'verified', label: 'Verified', count: profiles.length > 0 ? categoryCounts.verified : undefined },
              { value: 'students', label: 'Students' },
              { value: 'mentors', label: 'Mentors' },
              { value: 'leads', label: 'Leads' },
            ]}
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', width: '100%', maxWidth: 490, minWidth: 0 }}>
            <label className="sr-only" htmlFor="member-search">Search members, skills, projects, or contributions</label>
            <input
              id="member-search"
              className="search-input search-input-glass"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, skill, or project…"
              style={{ flex: '1 1 180px', minWidth: 0 }}
            />
            <select
              className="field-select"
              aria-label="Sort members"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as MemberSort)}
              style={{ width: 'auto', minHeight: 38 }}
            >
              <option value="default">Default order</option>
              <option value="projects">Most projects</option>
              <option value="verified">Verified first</option>
            </select>
            {(query || activeSkill !== 'All' || category !== 'all') && (
              <button
                type="button"
                className="button button-ghost button-sm"
                onClick={() => { setQuery(''); setActiveSkill('All'); setCategory('all'); setSortBy('default') }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {topSkills.length > 0 && (
          <div className="chip-bar" role="group" aria-label="Filter members by skill">
            <button
              type="button"
              className={`filter-chip ${activeSkill === 'All' ? 'active' : ''}`}
              onClick={() => setActiveSkill('All')}
            >
              All skills
            </button>
            {topSkills.map((skill) => (
              <button
                key={skill}
                type="button"
                className={`filter-chip ${activeSkill === skill ? 'active' : ''}`}
                onClick={() => setActiveSkill(skill)}
              >
                {skill}
              </button>
            ))}
          </div>
        )}
      </div>

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load the member directory"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to display published community members."
        />
      ) : error ? (
        <EmptyState title="Could not load members" description={error} variant="error" />
      ) : isLoading ? (
        <div className="grid-4">
          <Skeleton variant="card" count={8} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={profiles.length === 0 ? 'No public members yet' : 'No members match those filters'}
          description={
            profiles.length === 0
              ? 'Be among the first Cohort 01 builders to publish your profile and join the directory.'
              : 'Try a different keyword or clear the active category/skill filter.'
          }
          action={
            profiles.length === 0 ? (
              <Link to="/profile/edit" className="button button-primary button-sm" style={{ marginTop: 4 }}>
                Create your profile →
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <StaggerGroup className="grid-4">
            {paginated.map((profile) => (
              <StaggerItem key={profile.id}>
                <MemberCard
                  profile={profile}
                  projectCount={projectCountByUser.get(profile.id) ?? 0}
                />
              </StaggerItem>
            ))}
          </StaggerGroup>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
            label="members"
          />
        </>
      )}
    </section>
  )
}

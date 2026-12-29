import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import MemberCard from '../../components/cards/MemberCard'
import { StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import EmptyState from '../../components/ui/EmptyState'
import FilterBar from '../../components/ui/FilterBar'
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

const PAGE_SIZE = 12

export default function MembersPage() {
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [projects, setProjects] = useState<PublicProject[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<MemberCategory>('all')
  const [activeSkill, setActiveSkill] = useState('All')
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
  }, [query, category, activeSkill])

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

  const categoryCounts = useMemo(() => {
    return {
      all: profiles.length,
      verified: profiles.filter((p) => p.verification_level && p.verification_level !== 'registered').length,
      students: profiles.filter((p) => /student|learner|beginner/i.test(p.member_role ?? '')).length,
      mentors: profiles.filter((p) => /mentor|advisor/i.test(p.member_role ?? '')).length,
      leads: profiles.filter((p) => /lead|founder|organizer|admin|core/i.test(p.member_role ?? '')).length,
    }
  }, [profiles])

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return profiles.filter((profile) => {
      if (category === 'verified' && (!profile.verification_level || profile.verification_level === 'registered')) {
        return false
      }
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

  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  )

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Community directory"
        title="Meet the builders."
        description="Browse members across code, circuits, design, and storytelling. Filter by role, verification, or skill — or search by project and contribution."
        stats={[
          { value: isLoading ? '—' : profiles.length, label: 'members' },
          { value: isLoading ? '—' : categoryCounts.verified, label: 'verified' },
          { value: isLoading ? '—' : projects.length, label: 'projects' },
          { value: isLoading ? '—' : topSkills.length, label: 'top skills' },
        ]}
        actions={
          <Link to="/profile/edit" className="button button-primary button-sm">
            + Add your profile
          </Link>
        }
      />

      <div style={{ marginBottom: 16 }}>
        <Tabs
          ariaLabel="Filter members by category"
          value={category}
          onChange={setCategory}
          items={[
            { value: 'all', label: 'All', count: categoryCounts.all },
            { value: 'verified', label: 'Verified', count: categoryCounts.verified },
            { value: 'students', label: 'Students', count: categoryCounts.students },
            { value: 'mentors', label: 'Mentors', count: categoryCounts.mentors },
            { value: 'leads', label: 'Leads', count: categoryCounts.leads },
          ]}
        />
      </div>

      <FilterBar>
        <div className="search-row">
          <label className="sr-only" htmlFor="member-search">Search members, skills, projects, or contributions</label>
          <input
            id="member-search"
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, skill, project, or teammate contribution…"
          />
          {(query || activeSkill !== 'All' || category !== 'all') && (
            <button
              type="button"
              className="button button-ghost button-sm"
              onClick={() => { setQuery(''); setActiveSkill('All'); setCategory('all') }}
            >
              Clear
            </button>
          )}
        </div>

        {topSkills.length > 0 && (
          <div className="chip-bar" role="group" aria-label="Filter members by skill">
            <button
              type="button"
              className={`filter-chip ${activeSkill === 'All' ? 'active' : ''}`}
              onClick={() => setActiveSkill('All')}
            >
              All skills ({profiles.length})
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
      </FilterBar>

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load the member directory"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to display published community members."
        />
      ) : error ? (
        <EmptyState title="Could not load members" description={error} variant="error" />
      ) : isLoading ? (
        <div className="grid-4">
          <Skeleton variant="card" count={4} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={profiles.length === 0 ? 'No public members yet' : 'No members match those filters'}
          description={
            profiles.length === 0
              ? 'Be one of the first members to publish your profile and join the directory.'
              : 'Try a different keyword or clear the active category/skill filter.'
          }
          action={
            profiles.length === 0 ? (
              <Link to="/profile/edit" className="button button-primary button-sm" style={{ marginTop: 6 }}>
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

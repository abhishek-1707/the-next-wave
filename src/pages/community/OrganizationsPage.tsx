import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import Pagination from '../../components/ui/Pagination'
import Skeleton from '../../components/ui/Skeleton'
import Tabs from '../../components/ui/Tabs'
import VerificationBadge from '../../components/ui/VerificationBadge'
import { StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import { fetchPublicProfiles, type PublicProfile } from '../../lib/communityApi'
import {
  createOrganization,
  fetchOpportunitiesByOrg,
  fetchOrganizationBySlug,
  fetchOrganizationMembers,
  fetchOrganizations,
  type OpportunityRow,
  type OrganizationMemberRow,
  type OrganizationRow,
  type OrganizationType,
} from '../../lib/ecosystemApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { isSafeHttpUrl } from '../../lib/format'
import { supabaseIsConfigured } from '../../lib/supabase'

type OrganizationsPageProps = {
  user: User | null
}

const PAGE_SIZE = 9

function formatOrgType(value: OrganizationType): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function getToneClass(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 5
  return `avatar-tone-${Math.abs(hash) % 5}`
}

export default function OrganizationsPage({ user }: OrganizationsPageProps) {
  const { slug } = useParams()
  const navigate = useNavigate()

  const [orgs, setOrgs] = useState<OrganizationRow[]>([])
  const [activeOrg, setActiveOrg] = useState<OrganizationRow | null>(null)
  const [orgMembers, setOrgMembers] = useState<OrganizationMemberRow[]>([])
  const [orgOpportunities, setOrgOpportunities] = useState<OpportunityRow[]>([])
  const [profiles, setProfiles] = useState<PublicProfile[]>([])

  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [orgType, setOrgType] = useState<OrganizationType>('club')
  const [location, setLocation] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [description, setDescription] = useState('')

  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dirQuery, setDirQuery] = useState('')
  const [dirType, setDirType] = useState<'all' | OrganizationType>('all')
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [page, setPage] = useState(1)

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])

  useEffect(() => {
    setPage(1)
  }, [dirQuery, dirType, verifiedOnly])

  const filteredOrgs = useMemo(() => {
    const q = dirQuery.trim().toLowerCase()
    return orgs.filter((org) => {
      if (dirType !== 'all' && org.org_type !== dirType) return false
      if (verifiedOnly && !org.is_verified) return false
      if (!q) return true
      return `${org.name} ${org.location ?? ''} ${org.description ?? ''}`.toLowerCase().includes(q)
    })
  }, [dirQuery, dirType, orgs, verifiedOnly])

  const paginatedOrgs = useMemo(
    () => filteredOrgs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredOrgs, page],
  )

  useEffect(() => {
    if (!supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    if (slug) {
      Promise.all([fetchOrganizationBySlug(slug), fetchPublicProfiles().catch(() => [])])
        .then(async ([org, profileRows]) => {
          if (!active) return
          setProfiles(profileRows)
          setActiveOrg(org)
          if (org) {
            const [members, opps] = await Promise.all([
              fetchOrganizationMembers(org.id),
              fetchOpportunitiesByOrg(org.id),
            ])
            if (!active) return
            setOrgMembers(members)
            setOrgOpportunities(opps)
          }
        })
        .catch((caught) => {
          if (active) setError(getBackendErrorMessage(caught, 'Could not load organization.'))
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    } else {
      fetchOrganizations(false)
        .then((rows) => {
          if (active) setOrgs(rows)
        })
        .catch((caught) => {
          if (active) setError(getBackendErrorMessage(caught, 'Could not load organizations.'))
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    }

    return () => { active = false }
  }, [slug])

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (websiteUrl.trim() && !isSafeHttpUrl(websiteUrl.trim())) {
      setError('Website URL must start with http:// or https://.')
      return
    }
    setIsCreating(true)
    setError('')
    setNotice('')
    try {
      const created = await createOrganization({
        name,
        org_type: orgType,
        location,
        website_url: websiteUrl,
        description,
        createdBy: user.id,
      })
      setShowCreate(false)
      setName('')
      setLocation('')
      setWebsiteUrl('')
      setDescription('')
      setNotice(`Created "${created.name}". Verification can be requested via /app/verification.`)
      navigate(`/organizations/${created.slug}`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not create organization page.'))
    } finally {
      setIsCreating(false)
    }
  }

  if (slug) {
    return (
      <section className="page-shell wrap">
        <Link to="/organizations" className="breadcrumb">← All organizations</Link>
        {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}
        {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}

        {isLoading ? (
          <div style={{ display: 'grid', gap: 18 }}>
            <Skeleton variant="hero" count={1} />
            <div className="grid-2"><Skeleton variant="card" count={2} /></div>
          </div>
        ) : error && !activeOrg ? (
          <EmptyState
            variant="error"
            title="Could not load organization"
            description={error}
            action={<Link to="/organizations" className="button button-secondary button-sm" style={{ marginTop: 8 }}>Back to directory →</Link>}
          />
        ) : !activeOrg ? (
          <EmptyState
            title="Organization not found"
            description="This organization page may not exist or is inactive."
            action={<Link to="/organizations" className="button button-secondary button-sm" style={{ marginTop: 8 }}>Back to directory →</Link>}
          />
        ) : (
          <div style={{ display: 'grid', gap: 28 }}>
            <div data-glass="" className="nw-grid nw-glass-container nw-glass-container-balanced" style={{ alignItems: 'center', gap: 'clamp(20px, 3vw, 36px)' }}>
              <div className="nw-col-8" style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div className="org-emblem" aria-hidden="true">{activeOrg.name.charAt(0).toUpperCase()}</div>
                  <div className="tag-list">
                    <span className="tag tag-cyan">{formatOrgType(activeOrg.org_type)}</span>
                    {activeOrg.is_verified ? (
                      <VerificationBadge level="org_verified" />
                    ) : (
                      <span className="tag">Unverified</span>
                    )}
                  </div>
                </div>
                <h1 style={{ margin: 0 }}>{activeOrg.name}</h1>
                {activeOrg.location && <p className="text-muted" style={{ margin: 0 }}>{activeOrg.location}</p>}
                {activeOrg.description && <p className="text-secondary" style={{ margin: 0, maxWidth: 720 }}>{activeOrg.description}</p>}
              </div>
              <div className="nw-col-4" style={{ display: 'grid', gap: 10, justifyItems: 'stretch' }}>
                {isSafeHttpUrl(activeOrg.website_url) && (
                  <a href={activeOrg.website_url} target="_blank" rel="noreferrer" data-glass="" className="nw-glass-btn nw-glass-btn-primary">
                    Visit website ↗
                  </a>
                )}
                {!activeOrg.is_verified && user?.id === activeOrg.created_by && (
                  <Link to="/app/verification" data-glass="" className="nw-glass-btn">
                    Request org verification →
                  </Link>
                )}
                <div className="mono text-muted" style={{ fontSize: 12, paddingTop: 6 }}>
                  {orgMembers.length} member{orgMembers.length === 1 ? '' : 's'} · {orgOpportunities.length} open role{orgOpportunities.length === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>Open opportunities ({orgOpportunities.length})</h2>
              {orgOpportunities.length === 0 ? (
                <EmptyState
                  title="No open opportunities posted"
                  description="Verified organizations can post internships, open-source programs, and fellowships."
                />
              ) : (
                <div className="grid-2">
                  {orgOpportunities.map((op) => (
                    <article key={op.id} data-glass="" className="card" style={{ display: 'grid', gap: 8 }}>
                      <div className="tag-list">
                        <span className="tag tag-amber">{op.opportunity_type.replace(/_/g, ' ')}</span>
                        <span className="tag">{op.work_mode}</span>
                      </div>
                      <h3 style={{ margin: 0 }}>{op.title}</h3>
                      <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{op.description}</p>
                      {isSafeHttpUrl(op.source_url) && (
                        <div>
                          <a href={op.source_url} target="_blank" rel="noreferrer" className="button button-primary button-sm">
                            Official link ↗
                          </a>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 style={{ fontSize: 22, marginBottom: 14 }}>Team &amp; members ({orgMembers.length})</h2>
              {orgMembers.length === 0 ? (
                <EmptyState title="No public members listed yet" description="Organization leads will appear here." />
              ) : (
                <div className="grid-3">
                  {orgMembers.map((member) => {
                    const prof = profilesById.get(member.user_id)
                    const label = prof?.display_name ?? 'Community member'
                    return (
                      <article key={member.user_id} data-glass="" className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className={`avatar-circle ${getToneClass(prof?.slug ?? member.user_id)}`} aria-hidden="true">
                          {label.charAt(0).toUpperCase()}
                        </div>
                        <div style={{ display: 'grid', gap: 3, minWidth: 0 }}>
                          <span className="tag tag-cyan">{member.role}</span>
                          <strong>
                            {prof ? <Link to={`/members/${prof.slug}`}>{prof.display_name}</Link> : label}
                          </strong>
                          {prof?.headline && <span className="text-muted" style={{ fontSize: 12.5 }}>{prof.headline}</span>}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Organizations & clubs"
        title="Partner communities, clubs & teams."
        description="Discover student chapters, startups, and partner communities building with The Next Wave. Verified organizations can publish opportunities directly."
        variant="compact"
        stats={orgs.length > 0 ? [
          { value: orgs.length, label: 'organizations' },
          { value: orgs.filter((o) => o.is_verified).length, label: 'verified' },
        ] : undefined}
        actions={
          user ? (
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={() => setShowCreate((open) => !open)}
            >
              {showCreate ? 'Close form' : 'Create organization page'}
            </button>
          ) : (
            <Link to="/signin" className="button button-primary button-sm">Sign in to create →</Link>
          )
        }
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <Modal
        isOpen={Boolean(showCreate && user)}
        onClose={() => setShowCreate(false)}
        title="Create an organization page"
        description="New pages start as unverified. An administrator can verify your club/organization once reviewed."
        footer={(
          <>
            <button type="button" className="button button-ghost button-sm" onClick={() => setShowCreate(false)}>Cancel</button>
            <button type="submit" form="create-org-form" className="button button-primary button-sm" disabled={isCreating}>
              {isCreating ? 'Creating…' : 'Create page'}
            </button>
          </>
        )}
      >
        <form id="create-org-form" className="auth-form" onSubmit={(e) => { void handleCreateOrg(e) }}>
          <label className="field-label">
            <span>Organization name</span>
            <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="form-grid-2">
            <label className="field-label">
              <span>Type</span>
              <select value={orgType} onChange={(e) => setOrgType(e.target.value as OrganizationType)}>
                <option value="club">Student club</option>
                <option value="college">College / university</option>
                <option value="community">Partner community</option>
                <option value="startup">Startup</option>
                <option value="company">Company</option>
                <option value="nonprofit">Nonprofit</option>
              </select>
            </label>
            <label className="field-label">
              <span>Location (optional)</span>
              <input maxLength={120} placeholder="Remote, Bengaluru, etc." value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>
          </div>
          <label className="field-label">
            <span>Website URL (optional)</span>
            <input type="url" placeholder="https://…" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
          </label>
          <label className="field-label">
            <span>Description</span>
            <textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
        </form>
      </Modal>

      {orgs.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <Tabs
            ariaLabel="Filter organizations by type"
            value={dirType}
            onChange={setDirType}
            items={[
              { value: 'all', label: 'All' },
              { value: 'club', label: 'Clubs' },
              { value: 'college', label: 'Colleges' },
              { value: 'community', label: 'Communities' },
              { value: 'startup', label: 'Startups' },
              { value: 'company', label: 'Companies' },
            ]}
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', width: '100%', maxWidth: 400, minWidth: 0 }}>
            <input
              type="search"
              className="search-input search-input-glass"
              aria-label="Search organizations"
              placeholder="Search name or location…"
              value={dirQuery}
              onChange={(e) => setDirQuery(e.target.value)}
              style={{ flex: '1 1 170px', minWidth: 0 }}
            />
            <button
              type="button"
              className={`filter-chip ${verifiedOnly ? 'active' : ''}`}
              aria-pressed={verifiedOnly}
              onClick={() => setVerifiedOnly((v) => !v)}
            >
              Verified
            </button>
          </div>
        </div>
      )}

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load organizations"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local."
        />
      ) : isLoading ? (
        <div className="grid-3">
          <Skeleton variant="card" count={3} />
        </div>
      ) : filteredOrgs.length === 0 ? (
        <EmptyState
          title={orgs.length === 0 ? 'No organizations listed yet' : 'No organizations match these filters'}
          description={
            orgs.length === 0
              ? 'We keep our directory authentic. Create a page for your college club, open-source group, or startup.'
              : 'Try clearing the type filter or search term.'
          }
        />
      ) : (
        <>
          <StaggerGroup className="grid-3">
            {paginatedOrgs.map((org) => (
              <StaggerItem key={org.id}>
                <article data-glass="" className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="org-emblem" aria-hidden="true">{org.name.charAt(0).toUpperCase()}</div>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ margin: 0 }}>
                        <Link to={`/organizations/${org.slug}`}>{org.name}</Link>
                      </h3>
                      {org.location && <span className="text-muted" style={{ fontSize: 12.5 }}>{org.location}</span>}
                    </div>
                  </div>
                  <div className="tag-list">
                    <span className="tag tag-cyan">{formatOrgType(org.org_type)}</span>
                    {org.is_verified && <VerificationBadge level="org_verified" />}
                  </div>
                  {org.description && <p className="text-secondary org-desc-clamp" style={{ fontSize: 13.5, margin: 0 }}>{org.description}</p>}
                  <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                    <Link to={`/organizations/${org.slug}`} className="text-link" style={{ fontSize: 13 }}>
                      View organization →
                    </Link>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredOrgs.length}
            onPageChange={setPage}
            label="organizations"
          />
        </>
      )}
    </section>
  )
}

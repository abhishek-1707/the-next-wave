import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import VerificationBadge from '../../components/ui/VerificationBadge'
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

function formatOrgType(value: OrganizationType): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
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

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])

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
          <EmptyState title="Loading organization…" description="Fetching profile, members, and linked opportunities." />
        ) : !activeOrg ? (
          <EmptyState
            title="Organization not found"
            description="This organization page may not exist or is inactive."
            action={<Link to="/organizations" className="button button-secondary button-sm" style={{ marginTop: 8 }}>Back to directory →</Link>}
          />
        ) : (
          <div style={{ display: 'grid', gap: 28 }}>
            <div className="card" style={{ display: 'grid', gap: 14, padding: 28 }}>
              <div className="tag-list">
                <span className="tag tag-cyan">{formatOrgType(activeOrg.org_type)}</span>
                {activeOrg.is_verified ? (
                  <VerificationBadge level="org_verified" />
                ) : (
                  <span className="tag">Unverified</span>
                )}
              </div>
              <h1 style={{ margin: 0 }}>{activeOrg.name}</h1>
              {activeOrg.location && <p className="text-muted" style={{ margin: 0 }}>{activeOrg.location}</p>}
              {activeOrg.description && <p className="text-secondary" style={{ margin: 0, maxWidth: 720 }}>{activeOrg.description}</p>}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {isSafeHttpUrl(activeOrg.website_url) && (
                  <a href={activeOrg.website_url} target="_blank" rel="noreferrer" className="button button-primary button-sm">
                    Visit website ↗
                  </a>
                )}
                {!activeOrg.is_verified && user?.id === activeOrg.created_by && (
                  <Link to="/app/verification" className="button button-secondary button-sm">
                    Request org verification →
                  </Link>
                )}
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
                    <article key={op.id} className="card" style={{ display: 'grid', gap: 8 }}>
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
                    return (
                      <article key={member.user_id} className="card" style={{ display: 'grid', gap: 6 }}>
                        <div className="tag-list">
                          <span className="tag tag-cyan">{member.role}</span>
                        </div>
                        <strong>
                          {prof ? <Link to={`/members/${prof.slug}`}>{prof.display_name}</Link> : 'Community member'}
                        </strong>
                        {prof?.headline && <span className="text-muted" style={{ fontSize: 12.5 }}>{prof.headline}</span>}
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
        tone="cyan"
        stats={[
          { value: isLoading ? '—' : orgs.length, label: 'organizations' },
          { value: isLoading ? '—' : orgs.filter((o) => o.is_verified).length, label: 'verified' },
        ]}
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

      {!supabaseIsConfigured ? (
        <EmptyState
          title="Connect Supabase to load organizations"
          description="Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local."
        />
      ) : isLoading ? (
        <div className="grid-3">
          <Skeleton variant="card" count={3} />
        </div>
      ) : orgs.length === 0 ? (
        <EmptyState
          title="No organizations listed yet"
          description="We keep our directory authentic. Create a page for your college club, open-source group, or startup."
        />
      ) : (
        <div className="grid-3">
          {orgs.map((org) => (
            <article key={org.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="tag-list">
                <span className="tag tag-cyan">{formatOrgType(org.org_type)}</span>
                {org.is_verified && <VerificationBadge level="org_verified" />}
              </div>
              <h3 style={{ margin: 0 }}>
                <Link to={`/organizations/${org.slug}`}>{org.name}</Link>
              </h3>
              {org.location && <span className="text-muted" style={{ fontSize: 12.5 }}>{org.location}</span>}
              {org.description && <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{org.description}</p>}
              <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                <Link to={`/organizations/${org.slug}`} className="text-link" style={{ fontSize: 13 }}>
                  View organization →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

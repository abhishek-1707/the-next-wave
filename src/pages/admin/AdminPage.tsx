import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { isSafeHttpUrl } from '../../lib/format'
import { supabaseIsConfigured } from '../../lib/supabase'
import {
  createOpportunity,
  deleteOpportunity,
  deleteOrganization,
  fetchAllOpportunitiesAdmin,
  fetchOrganizations,
  setOrganizationVerified,
  type NewOpportunityInput,
  type OpportunityRow,
  type OrganizationRow,
} from '../../lib/ecosystemApi'
import {
  checkMyRoles,
  createAdminEvent,
  createAdminResource,
  createVerificationSignedUrl,
  deleteAdminEvent,
  deleteAdminResource,
  fetchAdminEvents,
  fetchAdminResources,
  fetchAllReports,
  fetchAllVerificationRequests,
  fetchAuditLogs,
  reviewVerificationRequest,
  updateReportStatus,
  type AdminEventRow,
  type AdminResourceRow,
  type AuditLogRow,
  type MyRolesSummary,
  type NewAdminEventInput,
  type NewAdminResourceInput,
  type ReportRow,
  type ReportStatus,
  type VerificationRequestRow,
} from '../../lib/trustAdminApi'

type AdminPageProps = {
  user: User | null
}

type AdminTab = 'verification' | 'reports' | 'hubs' | 'opportunities' | 'organizations' | 'audit'

const INITIAL_EVENT: NewAdminEventInput = {
  title: '',
  description: '',
  event_type: 'workshop',
  format: 'online',
  organizer: 'The Next Wave',
  location: '',
  start_at: null,
  registration_deadline: null,
  eligibility: 'Open to all',
  registration_url: '',
  cta_label: 'Register',
  is_featured: false,
  status: 'published',
}

const INITIAL_RESOURCE: NewAdminResourceInput = {
  title: '',
  description: '',
  topic: 'Web Dev',
  level: 'Beginner',
  resource_type: 'guide',
  url: '',
  is_featured: false,
  sort_order: 10,
}

const INITIAL_OPPORTUNITY: NewOpportunityInput = {
  title: '',
  organization_name: '',
  description: '',
  opportunity_type: 'internship',
  work_mode: 'remote',
  location: 'Global',
  eligibility: 'Open to eligible students and builders',
  topics: [],
  source_url: '',
  deadline: null,
  stipend_or_pay: '',
  status: 'open',
  is_featured: false,
}

export default function AdminPage({ user }: AdminPageProps) {
  const [roles, setRoles] = useState<MyRolesSummary>({ roles: [], isAdmin: false, isModerator: false })
  const [roleLoading, setRoleLoading] = useState(supabaseIsConfigured)
  const [activeTab, setActiveTab] = useState<AdminTab>('reports')

  const [verifications, setVerifications] = useState<VerificationRequestRow[]>([])
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})
  const [reports, setReports] = useState<ReportRow[]>([])
  const [events, setEvents] = useState<AdminEventRow[]>([])
  const [resources, setResources] = useState<AdminResourceRow[]>([])
  const [opportunities, setOpportunities] = useState<OpportunityRow[]>([])
  const [organizations, setOrganizations] = useState<OrganizationRow[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([])

  const [eventForm, setEventForm] = useState<NewAdminEventInput>(INITIAL_EVENT)
  const [resourceForm, setResourceForm] = useState<NewAdminResourceInput>(INITIAL_RESOURCE)
  const [oppForm, setOppForm] = useState<NewOpportunityInput>(INITIAL_OPPORTUNITY)
  const [oppTopicsInput, setOppTopicsInput] = useState('')
  const [verifFilter, setVerifFilter] = useState<'pending' | 'all'>('pending')
  const [reportFilter, setReportFilter] = useState<'open' | 'all'>('open')

  const [dataLoading, setDataLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!user || !supabaseIsConfigured) {
      setRoles({ roles: [], isAdmin: false, isModerator: false })
      setVerifications([])
      setReports([])
      setEvents([])
      setResources([])
      setOpportunities([])
      setOrganizations([])
      setAuditLogs([])
      setRoleLoading(false)
      return
    }
    let active = true
    setRoleLoading(true)
    checkMyRoles(user.id)
      .then((summary) => {
        if (!active) return
        setRoles(summary)
        setActiveTab(summary.isAdmin ? 'verification' : 'reports')
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not verify your access permissions.'))
      })
      .finally(() => {
        if (active) setRoleLoading(false)
      })
    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    if (!user || !supabaseIsConfigured || !roles.isModerator) return
    let active = true
    setDataLoading(true)
    setError('')

    const tasks: Promise<void>[] = [
      fetchAllReports().then((rows) => { if (active) setReports(rows) }),
    ]
    if (roles.isAdmin) {
      tasks.push(
        fetchAllVerificationRequests().then((rows) => { if (active) setVerifications(rows) }),
        fetchAdminEvents().then((rows) => { if (active) setEvents(rows) }),
        fetchAdminResources().then((rows) => { if (active) setResources(rows) }),
        fetchAllOpportunitiesAdmin().then((rows) => { if (active) setOpportunities(rows) }),
        fetchOrganizations(true).then((rows) => { if (active) setOrganizations(rows) }),
        fetchAuditLogs().then((rows) => { if (active) setAuditLogs(rows) }),
      )
    }

    Promise.all(tasks)
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load moderation data.'))
      })
      .finally(() => {
        if (active) setDataLoading(false)
      })

    return () => { active = false }
  }, [user?.id, roles.isAdmin, roles.isModerator])

  if (!user) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Sign in required"
          description="Only authorized moderators and administrators can open the moderation console."
          action={<Link to="/signin" className="button button-primary button-sm" style={{ marginTop: 8 }}>Sign in →</Link>}
        />
      </section>
    )
  }

  if (roleLoading) {
    return (
      <section className="page-shell wrap">
        <EmptyState title="Checking permissions…" description="Verifying your role with Supabase." />
      </section>
    )
  }

  if (!roles.isModerator) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Admin or moderator access required"
          description="Your account does not have moderation privileges. If you are a community lead, ask an existing admin to grant your role in Supabase."
          action={<Link to="/app/home" className="button button-secondary button-sm" style={{ marginTop: 8 }}>Return home →</Link>}
        />
      </section>
    )
  }

  const visibleVerifications = verifFilter === 'pending'
    ? verifications.filter((r) => r.status === 'pending')
    : verifications
  const visibleReports = reportFilter === 'open'
    ? reports.filter((r) => r.status === 'open' || r.status === 'reviewing')
    : reports

  async function refreshAudit() {
    if (!roles.isAdmin) return
    try {
      setAuditLogs(await fetchAuditLogs())
    } catch {
      // Non-blocking secondary refresh
    }
  }

  async function handlePreviewEvidence(req: VerificationRequestRow) {
    setBusyId(`preview-${req.id}`)
    setError('')
    const win = window.open('', '_blank', 'noopener,noreferrer')
    try {
      const url = await createVerificationSignedUrl(req.evidence_path, 120)
      if (win) win.location.href = url
      else setNotice('Popup blocked. Please allow popups for this site to preview private evidence.')
    } catch (caught) {
      win?.close()
      setError(getBackendErrorMessage(caught, 'Could not generate signed evidence URL.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleReview(req: VerificationRequestRow, decision: 'approved' | 'rejected') {
    const note = reviewNotes[req.id] ?? ''
    setBusyId(req.id)
    setError('')
    setNotice('')
    try {
      await reviewVerificationRequest(req.id, decision, note)
      const fresh = await fetchAllVerificationRequests()
      setVerifications(fresh)
      await refreshAudit()
      setNotice(`Verification request ${decision}. Profile badge and member notification updated.`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not complete verification review.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleReportAction(report: ReportRow, status: ReportStatus) {
    if (!user) return
    setBusyId(report.id)
    setError('')
    setNotice('')
    try {
      await updateReportStatus(report.id, status, user.id)
      setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status } : r)))
      await refreshAudit()
      setNotice(`Report marked as ${status}.`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update report status.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!eventForm.title.trim()) {
      setError('Event title is required.')
      return
    }
    if (eventForm.registration_url && !isSafeHttpUrl(eventForm.registration_url)) {
      setError('Registration URL must start with http:// or https://.')
      return
    }
    setBusyId('create-event')
    setError('')
    setNotice('')
    try {
      const created = await createAdminEvent(eventForm, user.id)
      setEvents((prev) => [created, ...prev])
      setEventForm(INITIAL_EVENT)
      await refreshAudit()
      setNotice(`Published event "${created.title}".`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not create event.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteEvent(id: string) {
    if (!user) return
    setBusyId(`del-event-${id}`)
    setError('')
    try {
      await deleteAdminEvent(id, user.id)
      setEvents((prev) => prev.filter((item) => item.id !== id))
      await refreshAudit()
      setNotice('Event deleted.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete event.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleCreateResource(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!resourceForm.title.trim() || !isSafeHttpUrl(resourceForm.url)) {
      setError('Resource title and a valid http(s) URL are required.')
      return
    }
    setBusyId('create-resource')
    setError('')
    setNotice('')
    try {
      const created = await createAdminResource(resourceForm, user.id)
      setResources((prev) => [created, ...prev])
      setResourceForm(INITIAL_RESOURCE)
      await refreshAudit()
      setNotice(`Added learning resource "${created.title}".`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not create learning resource.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteResource(id: string) {
    if (!user) return
    setBusyId(`del-res-${id}`)
    setError('')
    try {
      await deleteAdminResource(id, user.id)
      setResources((prev) => prev.filter((item) => item.id !== id))
      await refreshAudit()
      setNotice('Learning resource deleted.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete learning resource.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleCreateOpportunity(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    if (!oppForm.title.trim() || !oppForm.organization_name.trim() || !isSafeHttpUrl(oppForm.source_url)) {
      setError('Title, organization name, and a valid http(s) official URL are required.')
      return
    }
    const topics = oppTopicsInput.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10)
    setBusyId('create-opp')
    setError('')
    setNotice('')
    try {
      const created = await createOpportunity({ ...oppForm, topics }, user.id, true)
      setOpportunities((prev) => [created, ...prev])
      setOppForm(INITIAL_OPPORTUNITY)
      setOppTopicsInput('')
      await refreshAudit()
      setNotice(`Posted opportunity "${created.title}".`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not create opportunity.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteOpportunity(id: string) {
    if (!user) return
    setBusyId(`del-opp-${id}`)
    setError('')
    try {
      await deleteOpportunity(id, user.id)
      setOpportunities((prev) => prev.filter((item) => item.id !== id))
      await refreshAudit()
      setNotice('Opportunity deleted.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete opportunity.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggleOrgVerified(org: OrganizationRow) {
    if (!user) return
    setBusyId(`org-${org.id}`)
    setError('')
    try {
      const next = !org.is_verified
      await setOrganizationVerified(org.id, next, user.id)
      setOrganizations((prev) => prev.map((row) => (row.id === org.id ? { ...row, is_verified: next } : row)))
      await refreshAudit()
      setNotice(next ? `Verified "${org.name}".` : `Removed verification from "${org.name}".`)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update organization verification.'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteOrg(id: string) {
    if (!user) return
    setBusyId(`del-org-${id}`)
    setError('')
    try {
      await deleteOrganization(id, user.id)
      setOrganizations((prev) => prev.filter((item) => item.id !== id))
      await refreshAudit()
      setNotice('Organization deleted.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete organization.'))
    } finally {
      setBusyId(null)
    }
  }

  const pendingVerifCount = verifications.filter((v) => v.status === 'pending').length
  const openReportCount = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length

  return (
    <section className="page-shell wrap">
      <div className="page-top-bar">
        <div className="page-intro">
          <p className="eyebrow" style={{ color: 'var(--accent-amber)' }}>Moderation &amp; trust</p>
          <h1>Admin console.</h1>
          <p>
            Signed in with role: <strong>{roles.roles.join(', ')}</strong>. Sensitive actions are written to the
            append-only audit log.
          </p>
        </div>
        <Link to="/app/home" className="button button-secondary button-sm">Member home →</Link>
      </div>

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <div className="filter-bar" style={{ marginBottom: 22 }}>
        {roles.isAdmin && (
          <button
            type="button"
            className={`filter-chip ${activeTab === 'verification' ? 'active' : ''}`}
            onClick={() => setActiveTab('verification')}
          >
            Verification Queue ({pendingVerifCount})
          </button>
        )}
        <button
          type="button"
          className={`filter-chip ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          Reports ({openReportCount})
        </button>
        {roles.isAdmin && (
          <>
            <button
              type="button"
              className={`filter-chip ${activeTab === 'hubs' ? 'active' : ''}`}
              onClick={() => setActiveTab('hubs')}
            >
              Events &amp; Resources
            </button>
            <button
              type="button"
              className={`filter-chip ${activeTab === 'opportunities' ? 'active' : ''}`}
              onClick={() => setActiveTab('opportunities')}
            >
              Opportunities ({opportunities.length})
            </button>
            <button
              type="button"
              className={`filter-chip ${activeTab === 'organizations' ? 'active' : ''}`}
              onClick={() => setActiveTab('organizations')}
            >
              Organizations ({organizations.length})
            </button>
            <button
              type="button"
              className={`filter-chip ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              Audit Log ({auditLogs.length})
            </button>
          </>
        )}
      </div>

      {dataLoading ? (
        <EmptyState title="Loading moderation console…" description="Fetching queues and recent audit entries." />
      ) : activeTab === 'verification' && roles.isAdmin ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="filter-bar">
            <button
              type="button"
              className={`filter-chip ${verifFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setVerifFilter('pending')}
            >
              Pending ({pendingVerifCount})
            </button>
            <button
              type="button"
              className={`filter-chip ${verifFilter === 'all' ? 'active' : ''}`}
              onClick={() => setVerifFilter('all')}
            >
              All ({verifications.length})
            </button>
          </div>

          {visibleVerifications.length === 0 ? (
            <EmptyState
              title="No verification requests here"
              description={verifFilter === 'pending' ? 'The verification queue is clear.' : 'No requests have been submitted yet.'}
            />
          ) : (
            visibleVerifications.map((req) => (
              <article key={req.id} className="card" style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={req.status === 'approved' ? 'tag tag-green' : req.status === 'rejected' ? 'tag tag-terracotta' : 'tag tag-amber'}>
                      {req.status}
                    </span>
                    <span className="tag tag-cyan">{req.requested_level}</span>
                    <span className="tag">{req.evidence_type.replace(/_/g, ' ')}</span>
                  </div>
                  <span className="text-muted" style={{ fontSize: 12 }}>
                    User {req.user_id.slice(0, 8)}… · {new Date(req.created_at).toLocaleString()}
                  </span>
                </div>

                {req.notes && <p className="text-secondary" style={{ margin: 0, fontSize: 13.5 }}>{req.notes}</p>}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={busyId === `preview-${req.id}`}
                    onClick={() => { void handlePreviewEvidence(req) }}
                  >
                    {busyId === `preview-${req.id}` ? 'Opening…' : 'Preview evidence (120s link) ↗'}
                  </button>
                </div>

                {req.status === 'pending' ? (
                  <div style={{ display: 'grid', gap: 10, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                    <input
                      type="text"
                      placeholder="Optional reviewer note (shown to member)"
                      maxLength={400}
                      value={reviewNotes[req.id] ?? ''}
                      onChange={(e) => setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="button button-primary button-sm"
                        disabled={busyId === req.id}
                        onClick={() => { void handleReview(req, 'approved') }}
                      >
                        Approve &amp; verify
                      </button>
                      <button
                        type="button"
                        className="button button-ghost button-sm"
                        disabled={busyId === req.id}
                        onClick={() => { void handleReview(req, 'rejected') }}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  req.reviewer_note && (
                    <p className="text-muted" style={{ margin: 0, fontSize: 12.5 }}>
                      Reviewer note: {req.reviewer_note}
                    </p>
                  )
                )}
              </article>
            ))
          )}
        </div>
      ) : activeTab === 'reports' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="filter-bar">
            <button
              type="button"
              className={`filter-chip ${reportFilter === 'open' ? 'active' : ''}`}
              onClick={() => setReportFilter('open')}
            >
              Open / Reviewing ({openReportCount})
            </button>
            <button
              type="button"
              className={`filter-chip ${reportFilter === 'all' ? 'active' : ''}`}
              onClick={() => setReportFilter('all')}
            >
              All ({reports.length})
            </button>
          </div>

          {visibleReports.length === 0 ? (
            <EmptyState
              title="No reports to review"
              description={reportFilter === 'open' ? 'Everything looks clean right now.' : 'No community reports submitted yet.'}
            />
          ) : (
            visibleReports.map((report) => (
              <article key={report.id} className="card" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={report.status === 'resolved' ? 'tag tag-green' : report.status === 'dismissed' ? 'tag' : 'tag tag-terracotta'}>
                      {report.status}
                    </span>
                    <span className="tag tag-amber">{report.reason.replace(/_/g, ' ')}</span>
                    <span className="tag">{report.target_type}</span>
                  </div>
                  <span className="text-muted" style={{ fontSize: 12 }}>
                    {new Date(report.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="text-muted" style={{ margin: 0, fontSize: 12.5 }}>
                  Target ID: <code>{report.target_id}</code>
                </p>
                {report.details && <p className="text-secondary" style={{ margin: 0, fontSize: 13.5 }}>{report.details}</p>}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {report.status !== 'reviewing' && (
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={busyId === report.id}
                      onClick={() => { void handleReportAction(report, 'reviewing') }}
                    >
                      Mark reviewing
                    </button>
                  )}
                  {report.status !== 'resolved' && (
                    <button
                      type="button"
                      className="button button-primary button-sm"
                      disabled={busyId === report.id}
                      onClick={() => { void handleReportAction(report, 'resolved') }}
                    >
                      Resolve
                    </button>
                  )}
                  {report.status !== 'dismissed' && (
                    <button
                      type="button"
                      className="button button-ghost button-sm"
                      disabled={busyId === report.id}
                      onClick={() => { void handleReportAction(report, 'dismissed') }}
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      ) : activeTab === 'hubs' && roles.isAdmin ? (
        <div style={{ display: 'grid', gap: 28 }}>
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form className="card auth-form" onSubmit={(e) => { void handleCreateEvent(e) }}>
              <h2 style={{ fontSize: 20, margin: 0 }}>Create event</h2>
              <label className="field-label">
                <span>Title</span>
                <input
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
                />
              </label>
              <label className="field-label">
                <span>Description</span>
                <textarea
                  rows={2}
                  value={eventForm.description}
                  onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>
              <div className="grid-2" style={{ gap: 10 }}>
                <label className="field-label">
                  <span>Type</span>
                  <select
                    value={eventForm.event_type}
                    onChange={(e) => setEventForm((p) => ({ ...p, event_type: e.target.value as NewAdminEventInput['event_type'] }))}
                  >
                    <option value="hackathon">Hackathon</option>
                    <option value="workshop">Workshop</option>
                    <option value="webinar">Webinar</option>
                    <option value="meetup">Meetup</option>
                    <option value="competition">Competition</option>
                    <option value="community_session">Community session</option>
                    <option value="mentorship">Mentorship</option>
                  </select>
                </label>
                <label className="field-label">
                  <span>Format</span>
                  <select
                    value={eventForm.format}
                    onChange={(e) => setEventForm((p) => ({ ...p, format: e.target.value as NewAdminEventInput['format'] }))}
                  >
                    <option value="online">Online</option>
                    <option value="in_person">In person</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                <span>Registration URL (optional)</span>
                <input
                  type="url"
                  placeholder="https://…"
                  value={eventForm.registration_url ?? ''}
                  onChange={(e) => setEventForm((p) => ({ ...p, registration_url: e.target.value }))}
                />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={eventForm.is_featured}
                  onChange={(e) => setEventForm((p) => ({ ...p, is_featured: e.target.checked }))}
                />
                <span>Feature at top of /events</span>
              </label>
              <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-event'}>
                {busyId === 'create-event' ? 'Publishing…' : 'Publish event'}
              </button>
            </form>

            <form className="card auth-form" onSubmit={(e) => { void handleCreateResource(e) }}>
              <h2 style={{ fontSize: 20, margin: 0 }}>Add learning resource</h2>
              <label className="field-label">
                <span>Title</span>
                <input
                  required
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm((p) => ({ ...p, title: e.target.value }))}
                />
              </label>
              <label className="field-label">
                <span>Description</span>
                <textarea
                  rows={2}
                  value={resourceForm.description}
                  onChange={(e) => setResourceForm((p) => ({ ...p, description: e.target.value }))}
                />
              </label>
              <div className="grid-2" style={{ gap: 10 }}>
                <label className="field-label">
                  <span>Topic</span>
                  <input
                    required
                    value={resourceForm.topic}
                    onChange={(e) => setResourceForm((p) => ({ ...p, topic: e.target.value }))}
                  />
                </label>
                <label className="field-label">
                  <span>Level</span>
                  <select
                    value={resourceForm.level}
                    onChange={(e) => setResourceForm((p) => ({ ...p, level: e.target.value as NewAdminResourceInput['level'] }))}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="All levels">All levels</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                <span>Resource URL</span>
                <input
                  type="url"
                  required
                  placeholder="https://…"
                  value={resourceForm.url}
                  onChange={(e) => setResourceForm((p) => ({ ...p, url: e.target.value }))}
                />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={resourceForm.is_featured}
                  onChange={(e) => setResourceForm((p) => ({ ...p, is_featured: e.target.checked }))}
                />
                <span>Feature in /learn</span>
              </label>
              <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-resource'}>
                {busyId === 'create-resource' ? 'Saving…' : 'Add resource'}
              </button>
            </form>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div style={{ display: 'grid', gap: 10 }}>
              <h3 style={{ fontSize: 18, margin: 0 }}>Published events ({events.length})</h3>
              {events.map((ev) => (
                <div key={ev.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <strong>{ev.title}</strong>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      {ev.event_type} · {ev.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyId === `del-event-${ev.id}`}
                    onClick={() => { void handleDeleteEvent(ev.id) }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <h3 style={{ fontSize: 18, margin: 0 }}>Learning resources ({resources.length})</h3>
              {resources.map((res) => (
                <div key={res.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div>
                    <strong>{res.title}</strong>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      {res.topic} · {res.level}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyId === `del-res-${res.id}`}
                    onClick={() => { void handleDeleteResource(res.id) }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeTab === 'opportunities' && roles.isAdmin ? (
        <div className="grid-2" style={{ alignItems: 'start', gap: 24 }}>
          <form className="card auth-form" onSubmit={(e) => { void handleCreateOpportunity(e) }}>
            <h2 style={{ fontSize: 20, margin: 0 }}>Post opportunity</h2>
            <label className="field-label">
              <span>Title</span>
              <input required value={oppForm.title} onChange={(e) => setOppForm((p) => ({ ...p, title: e.target.value }))} />
            </label>
            <label className="field-label">
              <span>Organization name</span>
              <input required value={oppForm.organization_name} onChange={(e) => setOppForm((p) => ({ ...p, organization_name: e.target.value }))} />
            </label>
            <div className="grid-2" style={{ gap: 10 }}>
              <label className="field-label">
                <span>Type</span>
                <select value={oppForm.opportunity_type} onChange={(e) => setOppForm((p) => ({ ...p, opportunity_type: e.target.value as NewOpportunityInput['opportunity_type'] }))}>
                  <option value="internship">Internship</option>
                  <option value="open_source">Open source</option>
                  <option value="fellowship">Fellowship</option>
                  <option value="research">Research</option>
                  <option value="job">Job</option>
                  <option value="grant">Grant</option>
                  <option value="volunteering">Volunteering</option>
                </select>
              </label>
              <label className="field-label">
                <span>Work mode</span>
                <select value={oppForm.work_mode} onChange={(e) => setOppForm((p) => ({ ...p, work_mode: e.target.value as NewOpportunityInput['work_mode'] }))}>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              <span>Official source URL</span>
              <input type="url" required placeholder="https://…" value={oppForm.source_url} onChange={(e) => setOppForm((p) => ({ ...p, source_url: e.target.value }))} />
            </label>
            <label className="field-label">
              <span>Description</span>
              <textarea rows={2} value={oppForm.description} onChange={(e) => setOppForm((p) => ({ ...p, description: e.target.value }))} />
            </label>
            <label className="field-label">
              <span>Topics (comma-separated)</span>
              <input value={oppTopicsInput} onChange={(e) => setOppTopicsInput(e.target.value)} placeholder="Open Source, Web Dev" />
            </label>
            <div className="grid-2" style={{ gap: 10 }}>
              <label className="field-label">
                <span>Deadline (optional)</span>
                <input type="date" value={oppForm.deadline ?? ''} onChange={(e) => setOppForm((p) => ({ ...p, deadline: e.target.value || null }))} />
              </label>
              <label className="field-label">
                <span>Stipend / pay (optional)</span>
                <input value={oppForm.stipend_or_pay} onChange={(e) => setOppForm((p) => ({ ...p, stipend_or_pay: e.target.value }))} />
              </label>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={oppForm.is_featured} onChange={(e) => setOppForm((p) => ({ ...p, is_featured: e.target.checked }))} />
              <span>Feature on /opportunities</span>
            </label>
            <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-opp'}>
              {busyId === 'create-opp' ? 'Publishing…' : 'Publish opportunity'}
            </button>
          </form>

          <div style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ fontSize: 18, margin: 0 }}>Listed opportunities ({opportunities.length})</h3>
            {opportunities.map((op) => (
              <div key={op.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <strong>{op.title}</strong>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    {op.organization_name} · {op.opportunity_type} · {op.status}
                  </div>
                </div>
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  disabled={busyId === `del-opp-${op.id}`}
                  onClick={() => { void handleDeleteOpportunity(op.id) }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === 'organizations' && roles.isAdmin ? (
        <div style={{ display: 'grid', gap: 12 }}>
          {organizations.length === 0 ? (
            <EmptyState title="No organizations yet" description="Organizations created by members will appear here for verification." />
          ) : (
            organizations.map((org) => (
              <article key={org.id} className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>{org.name}</strong>
                    <span className="tag tag-cyan">{org.org_type}</span>
                    <span className={org.is_verified ? 'tag tag-green' : 'tag'}>
                      {org.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </div>
                  <span className="text-muted" style={{ fontSize: 12.5 }}>
                    /organizations/{org.slug}{org.location ? ` · ${org.location}` : ''}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={org.is_verified ? 'button button-secondary button-sm' : 'button button-primary button-sm'}
                    disabled={busyId === `org-${org.id}`}
                    onClick={() => { void handleToggleOrgVerified(org) }}
                  >
                    {org.is_verified ? 'Revoke verification' : 'Verify org'}
                  </button>
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyId === `del-org-${org.id}`}
                    onClick={() => { void handleDeleteOrg(org.id) }}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {auditLogs.length === 0 ? (
            <EmptyState
              title="No audit log entries yet"
              description="Moderator and administrator actions will be recorded here automatically."
            />
          ) : (
            auditLogs.map((log) => (
              <article key={log.id} className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="tag tag-cyan">{log.action}</span>
                    <span className="tag">{log.target_type}</span>
                    <code style={{ fontSize: 12 }}>{log.target_id}</code>
                  </div>
                  {Object.keys(log.metadata ?? {}).length > 0 && (
                    <span className="text-muted" style={{ fontSize: 12 }}>
                      {JSON.stringify(log.metadata)}
                    </span>
                  )}
                </div>
                <span className="text-muted" style={{ fontSize: 12 }}>
                  {log.actor_id ? `${log.actor_id.slice(0, 8)}… · ` : ''}
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </article>
            ))
          )}
        </div>
      )}
    </section>
  )
}

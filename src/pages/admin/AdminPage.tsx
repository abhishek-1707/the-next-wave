import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'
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
import AnalyticsTab from './AnalyticsTab'
import AuditLogTab from './AuditLogTab'
import HubsTab from './HubsTab'
import OpportunitiesTab from './OpportunitiesTab'
import OrganizationsTab from './OrganizationsTab'
import ReportsTab from './ReportsTab'
import VerificationTab from './VerificationTab'

type AdminPageProps = {
  user: User | null
}

type AdminTab = 'analytics' | 'verification' | 'reports' | 'hubs' | 'opportunities' | 'organizations' | 'audit'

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
  const userId = user?.id

  useEffect(() => {
    if (!userId || !supabaseIsConfigured) {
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
    checkMyRoles(userId)
      .then((summary) => {
        if (!active) return
        setRoles(summary)
        setActiveTab(summary.isAdmin ? 'analytics' : 'reports')
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not verify your access permissions.'))
      })
      .finally(() => {
        if (active) setRoleLoading(false)
      })
    return () => { active = false }
  }, [userId])

  useEffect(() => {
    if (!userId || !supabaseIsConfigured || !roles.isModerator) return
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
  }, [userId, roles.isAdmin, roles.isModerator])

  if (!user) {
    return (
      <section className="page-shell wrap">
        <PageHeader
          eyebrow="Moderation & trust"
          title="Sign in required."
          description="Only authorized moderators and administrators can open the moderation console."
          variant="compact"
          actions={<Link to="/signin" className="button button-primary">Sign in →</Link>}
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
      <PageHeader
        eyebrow="Moderation & trust"
        title="Admin console."
        description={`Signed in with role: ${roles.roles.join(', ')}. Sensitive actions are written to the append-only audit log.`}
        tone="amber"
        stats={[
          { value: pendingVerifCount, label: 'pending verifications' },
          { value: openReportCount, label: 'open reports' },
          ...(roles.isAdmin ? [{ value: auditLogs.length, label: 'audit entries' }] : []),
        ]}
        actions={<Link to="/app/home" className="button button-secondary button-sm">Member home →</Link>}
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <div className="admin-shell">
        <aside data-glass="" className="admin-sidebar" aria-label="Admin sections">
          {roles.isAdmin && (
            <button
              type="button"
              className={`admin-nav-btn ${activeTab === 'analytics' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <span>Analytics</span>
            </button>
          )}
          {roles.isAdmin && (
            <button
              type="button"
              className={`admin-nav-btn ${activeTab === 'verification' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('verification')}
            >
              <span>Verification</span>
              <span className="nw-tab-count">{pendingVerifCount}</span>
            </button>
          )}
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'reports' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            <span>Reports</span>
            <span className="nw-tab-count">{openReportCount}</span>
          </button>
          {roles.isAdmin && (
            <>
              <button
                type="button"
                className={`admin-nav-btn ${activeTab === 'hubs' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('hubs')}
              >
                <span>Events &amp; Learn</span>
              </button>
              <button
                type="button"
                className={`admin-nav-btn ${activeTab === 'opportunities' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('opportunities')}
              >
                <span>Opportunities</span>
                <span className="nw-tab-count">{opportunities.length}</span>
              </button>
              <button
                type="button"
                className={`admin-nav-btn ${activeTab === 'organizations' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('organizations')}
              >
                <span>Organizations</span>
                <span className="nw-tab-count">{organizations.length}</span>
              </button>
              <button
                type="button"
                className={`admin-nav-btn ${activeTab === 'audit' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('audit')}
              >
                <span>Audit Log</span>
                <span className="nw-tab-count">{auditLogs.length}</span>
              </button>
            </>
          )}
        </aside>

        <div style={{ minWidth: 0 }}>
          {dataLoading && activeTab !== 'analytics' ? (
            <EmptyState title="Loading moderation console…" description="Fetching queues and recent audit entries." />
          ) : activeTab === 'analytics' && roles.isAdmin ? (
            <AnalyticsTab />
          ) : activeTab === 'verification' && roles.isAdmin ? (
            <VerificationTab
              verifications={verifications}
              filter={verifFilter}
              onFilterChange={setVerifFilter}
              reviewNotes={reviewNotes}
              onReviewNoteChange={(id, value) => setReviewNotes((prev) => ({ ...prev, [id]: value }))}
              busyId={busyId}
              onPreviewEvidence={(req) => { void handlePreviewEvidence(req) }}
              onReview={(req, decision) => { void handleReview(req, decision) }}
            />
          ) : activeTab === 'reports' ? (
            <ReportsTab
              reports={reports}
              filter={reportFilter}
              onFilterChange={setReportFilter}
              busyId={busyId}
              onAction={(report, status) => { void handleReportAction(report, status) }}
            />
          ) : activeTab === 'hubs' && roles.isAdmin ? (
            <HubsTab
              events={events}
              resources={resources}
              eventForm={eventForm}
              setEventForm={setEventForm}
              resourceForm={resourceForm}
              setResourceForm={setResourceForm}
              busyId={busyId}
              onCreateEvent={(e) => { void handleCreateEvent(e) }}
              onDeleteEvent={(id) => { void handleDeleteEvent(id) }}
              onCreateResource={(e) => { void handleCreateResource(e) }}
              onDeleteResource={(id) => { void handleDeleteResource(id) }}
            />
          ) : activeTab === 'opportunities' && roles.isAdmin ? (
            <OpportunitiesTab
              opportunities={opportunities}
              form={oppForm}
              setForm={setOppForm}
              topicsInput={oppTopicsInput}
              setTopicsInput={setOppTopicsInput}
              busyId={busyId}
              onCreate={(e) => { void handleCreateOpportunity(e) }}
              onDelete={(id) => { void handleDeleteOpportunity(id) }}
            />
          ) : activeTab === 'organizations' && roles.isAdmin ? (
            <OrganizationsTab
              organizations={organizations}
              busyId={busyId}
              onToggleVerified={(org) => { void handleToggleOrgVerified(org) }}
              onDelete={(id) => { void handleDeleteOrg(id) }}
            />
          ) : (
            <AuditLogTab auditLogs={auditLogs} />
          )}
        </div>
      </div>
    </section>
  )
}

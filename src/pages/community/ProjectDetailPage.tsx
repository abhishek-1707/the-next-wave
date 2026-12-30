import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import Skeleton from '../../components/ui/Skeleton'
import TimelineList from '../../components/ui/TimelineList'
import {
  fetchProjectById,
  fetchPublicProfiles,
  getProjectStatusClass,
  getProjectStatusLabel,
  isSafeHttpUrl,
  type PublicProfile,
  type PublicProject,
} from '../../lib/communityApi'
import {
  createProjectUpdate,
  deleteProjectUpdate,
  fetchMyJoinRequest,
  fetchProjectJoinRequests,
  fetchProjectMembers,
  fetchProjectUpdates,
  getUpdateTypeClass,
  getUpdateTypeLabel,
  respondToJoinRequest,
  submitJoinRequest,
  withdrawJoinRequest,
  type LinkedProjectMember,
  type ProjectJoinRequest,
  type ProjectUpdate,
  type ProjectUpdateType,
} from '../../lib/collaborationApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

export default function ProjectDetailPage({ user }: { user: User | null }) {
  const { id = '' } = useParams()
  const [project, setProject] = useState<PublicProject | null>(null)
  const [profiles, setProfiles] = useState<PublicProfile[]>([])
  const [linkedMembers, setLinkedMembers] = useState<LinkedProjectMember[]>([])
  const [updates, setUpdates] = useState<ProjectUpdate[]>([])
  const [joinRequests, setJoinRequests] = useState<ProjectJoinRequest[]>([])
  const [myRequest, setMyRequest] = useState<ProjectJoinRequest | null>(null)

  const [desiredRole, setDesiredRole] = useState('Contributor')
  const [joinMessage, setJoinMessage] = useState('')
  const [updateType, setUpdateType] = useState<ProjectUpdateType>('progress')
  const [updateTitle, setUpdateTitle] = useState('')
  const [updateBody, setUpdateBody] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const userId = user?.id

  useEffect(() => {
    if (!supabaseIsConfigured || !id) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError('')

    Promise.all([
      fetchProjectById(id),
      fetchPublicProfiles().catch(() => []),
      fetchProjectMembers(id).catch(() => []),
      fetchProjectUpdates(id).catch(() => []),
    ])
      .then(async ([proj, profileRows, memberRows, updateRows]) => {
        if (!active) return
        setProject(proj)
        setProfiles(profileRows)
        setLinkedMembers(memberRows)
        setUpdates(updateRows)

        if (proj && userId) {
          if (userId === proj.user_id) {
            const reqs = await fetchProjectJoinRequests(proj.id).catch(() => [])
            if (active) {
              setJoinRequests(reqs)
              setMyRequest(null)
            }
          } else {
            const mine = await fetchMyJoinRequest(proj.id, userId).catch(() => null)
            if (active) {
              setJoinRequests([])
              setMyRequest(mine)
            }
          }
        } else if (active) {
          setJoinRequests([])
          setMyRequest(null)
        }
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load this project.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [id, userId])

  const profilesById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
  const author = project ? profilesById.get(project.user_id) : undefined
  const isOwner = Boolean(user && project && user.id === project.user_id)
  const isLinkedMember = Boolean(user && linkedMembers.some((m) => m.profile_id === user.id))
  const canPostUpdate = isOwner || isLinkedMember

  async function handleJoinSubmit(event: FormEvent) {
    event.preventDefault()
    if (!user || !project || busyKey) return
    setBusyKey('join')
    setError('')
    setNotice('')
    try {
      const created = await submitJoinRequest({
        projectId: project.id,
        applicantId: user.id,
        desiredRole,
        message: joinMessage,
      })
      setMyRequest(created)
      setJoinMessage('')
      setNotice('Collaboration request sent to the project lead.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not send collaboration request.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleWithdraw() {
    if (!myRequest || busyKey) return
    setBusyKey('withdraw')
    setError('')
    try {
      await withdrawJoinRequest(myRequest.id)
      setMyRequest({ ...myRequest, status: 'withdrawn' })
      setNotice('Request withdrawn.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not withdraw request.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleRespond(requestId: string, decision: 'accepted' | 'declined') {
    if (!project || busyKey) return
    setBusyKey(`req-${requestId}`)
    setError('')
    try {
      await respondToJoinRequest(requestId, decision)
      setJoinRequests((prev) => prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r)))
      if (decision === 'accepted') {
        const refreshed = await fetchProjectMembers(project.id)
        setLinkedMembers(refreshed)
        setNotice('Teammate accepted and added to linked project members.')
      } else {
        setNotice('Request declined.')
      }
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not update request.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handlePostUpdate(event: FormEvent) {
    event.preventDefault()
    if (!user || !project || busyKey) return
    setBusyKey('update')
    setError('')
    try {
      const created = await createProjectUpdate({
        projectId: project.id,
        authorId: user.id,
        updateType,
        title: updateTitle,
        body: updateBody,
      })
      setUpdates((prev) => [created, ...prev])
      setUpdateTitle('')
      setUpdateBody('')
      setNotice('Timeline update posted.')
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not post update.'))
    } finally {
      setBusyKey(null)
    }
  }

  async function handleDeleteUpdate(updateId: string) {
    if (busyKey) return
    setBusyKey(`del-update-${updateId}`)
    try {
      await deleteProjectUpdate(updateId)
      setUpdates((prev) => prev.filter((u) => u.id !== updateId))
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not delete update.'))
    } finally {
      setBusyKey(null)
    }
  }

  if (!supabaseIsConfigured) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState
          title="Supabase is not connected yet"
          description="Connect your Supabase project in .env.local to view project details."
        />
      </section>
    )
  }

  if (isLoading) {
    return (
      <section className="page-shell wrap" style={{ display: 'grid', gap: 20 }}>
        <Skeleton variant="hero" count={1} />
        <div className="grid-2"><Skeleton variant="card" count={2} /></div>
      </section>
    )
  }

  if (error && !project) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState variant="error" title="Could not load project" description={error} />
      </section>
    )
  }

  if (!project) {
    return (
      <section className="page-shell wrap">
        <Link to="/projects" className="breadcrumb">← Back to projects</Link>
        <EmptyState title="Project not found" description="This project may have been removed or belongs to a private profile." />
      </section>
    )
  }

  const staticMembers = (project.team_members ?? []).filter((m) => m.name || m.contribution)
  const pendingRequests = joinRequests.filter((r) => r.status === 'pending')

  return (
    <section className="page-shell wrap">
      <Link to="/projects" className="breadcrumb">← Back to projects</Link>

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      {/* Hero identity banner (procedural fallback keeps visual weight when no cover image exists) */}
      <div style={{ marginBottom: 28 }}>
        {isSafeHttpUrl(project.cover_image_url) ? (
          <img
            src={project.cover_image_url}
            alt={`${project.title} cover`}
            style={{
              width: '100%',
              maxHeight: 380,
              objectFit: 'cover',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--glass-border)',
              display: 'block',
            }}
          />
        ) : (
          <div
            className="project-procedural-cover"
            style={{ width: '100%', minHeight: 200, maxHeight: 260, borderRadius: 'var(--radius-xl)', border: '1px solid var(--glass-border)' }}
          >
            <span style={{ fontSize: 'clamp(1.5rem, 3vw, 2.4rem)' }}>{project.title}</span>
          </div>
        )}
      </div>

      {/* Editorial 8/4 Case-Study Split */}
      <div className="nw-grid" style={{ alignItems: 'start', gap: 'clamp(24px, 4vw, 44px)' }}>
        <div className="nw-col-8" style={{ display: 'grid', gap: 28 }}>
          <article className="prose-panel" style={{ maxWidth: '100%', margin: 0 }}>
            <div className="tag-list">
              <span className={getProjectStatusClass(project.project_status)}>
                {getProjectStatusLabel(project.project_status)}
              </span>
              {(project.topics ?? []).map((topic) => (
                <Link key={topic} to={`/projects?topic=${encodeURIComponent(topic)}`} className="tag tag-cyan">
                  {topic}
                </Link>
              ))}
            </div>

            <div>
              <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', marginBottom: 10 }}>{project.title}</h1>
              {author && (
                <p className="text-muted" style={{ margin: 0 }}>
                  Led by{' '}
                  <Link to={`/members/${author.slug}`} className="text-link">
                    {author.display_name}
                  </Link>
                </p>
              )}
            </div>

            {project.description && (
              <div>
                <h2>About the project</h2>
                <p>{project.description}</p>
              </div>
            )}

            {project.contribution && (
              <div>
                <h2>Creator’s contribution</h2>
                <p>{project.contribution}</p>
              </div>
            )}

            {(linkedMembers.length > 0 || staticMembers.length > 0) && (
              <div>
                <h2>Team &amp; contributions</h2>
                <div className="grid-2" style={{ marginTop: 10 }}>
                  {linkedMembers.map((member) => {
                    const prof = member.profile_id ? profilesById.get(member.profile_id) : undefined
                    return (
                      <div key={member.id} className="lead-mini-card">
                        <b>
                          {prof ? (
                            <Link to={`/members/${prof.slug}`} className="text-link">{prof.display_name}</Link>
                          ) : member.display_name}
                        </b>
                        <span>{member.role}{member.is_lead ? ' · Lead' : ''}</span>
                        {member.contribution && (
                          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                            {member.contribution}
                          </p>
                        )}
                      </div>
                    )
                  })}
                  {staticMembers.map((member, index) => (
                    <div key={`${member.name}-${index}`} className="lead-mini-card">
                      <b>{member.name || 'Team member'}</b>
                      <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                        {member.contribution || 'Contributor'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>

      {/* Owner: Incoming join requests */}
      {isOwner && pendingRequests.length > 0 && (
        <div className="detail-section">
          <h2>Collaboration requests <span className="detail-count">{pendingRequests.length}</span></h2>
          <div style={{ display: 'grid', gap: 12 }}>
            {pendingRequests.map((req) => {
              const applicant = profilesById.get(req.applicant_id)
              return (
                <article key={req.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                  <div className="post-card-meta">
                    <span className="tag tag-amber">{req.desired_role}</span>
                    <strong>
                      {applicant ? (
                        <Link to={`/members/${applicant.slug}`} className="text-link">{applicant.display_name}</Link>
                      ) : 'Community member'}
                    </strong>
                    <span>· {new Date(req.created_at).toLocaleDateString()}</span>
                  </div>
                  {req.message && <p>{req.message}</p>}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="button button-primary button-sm" onClick={() => { void handleRespond(req.id, 'accepted') }}>
                      Accept &amp; add to team
                    </button>
                    <button type="button" className="button button-ghost button-sm" onClick={() => { void handleRespond(req.id, 'declined') }}>
                      Decline
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}

      {/* Visitor: Request to join */}
      {user && !isOwner && !isLinkedMember && (project.project_status === 'recruiting' || project.project_status === 'idea' || project.project_status === 'building') && (
        <div className="detail-section">
          <h2>Collaborate on this project</h2>
          {myRequest?.status === 'pending' ? (
            <div data-glass="" className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <span className="tag tag-amber" style={{ marginBottom: 6 }}>Request pending</span>
                <p style={{ margin: 0 }}>Applied as <strong>{myRequest.desired_role}</strong>.</p>
              </div>
              <button type="button" className="button button-ghost button-sm" onClick={() => { void handleWithdraw() }}>
                Withdraw request
              </button>
            </div>
          ) : (
            <form data-glass="" className="post-composer" onSubmit={handleJoinSubmit}>
              <label className="field-label">
                Role you’d like to help with
                <input
                  className="field-input"
                  required
                  maxLength={60}
                  value={desiredRole}
                  onChange={(e) => setDesiredRole(e.target.value)}
                  placeholder="e.g. Frontend Dev, UI Designer, Hardware"
                />
              </label>
              <label className="field-label">
                Short note to the lead
                <textarea
                  className="field-textarea"
                  rows={2}
                  maxLength={600}
                  value={joinMessage}
                  onChange={(e) => setJoinMessage(e.target.value)}
                  placeholder="Share relevant skills or why you're excited to join."
                />
              </label>
              <button type="submit" className="button button-primary button-sm" style={{ justifySelf: 'start' }}>
                Request to join →
              </button>
            </form>
          )}
        </div>
      )}

      {/* Project timeline updates */}
      <div className="detail-section">
        <h2>Project timeline <span className="detail-count">{updates.length}</span></h2>

        {canPostUpdate && (
          <form data-glass="" className="post-composer" onSubmit={handlePostUpdate}>
            <div className="form-grid-2">
              <label className="field-label">
                Update title
                <input
                  className="field-input"
                  required
                  minLength={3}
                  maxLength={140}
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  placeholder="e.g. Shipped MVP authentication & API"
                />
              </label>
              <label className="field-label">
                Update type
                <select className="field-select" value={updateType} onChange={(e) => setUpdateType(e.target.value as ProjectUpdateType)}>
                  <option value="progress">Progress</option>
                  <option value="milestone">Milestone</option>
                  <option value="demo">Demo</option>
                  <option value="blocker">Blocker</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              Details
              <textarea
                className="field-textarea"
                rows={3}
                required
                maxLength={2000}
                value={updateBody}
                onChange={(e) => setUpdateBody(e.target.value)}
                placeholder="Share what changed, what broke, or what's next."
              />
            </label>
            <button type="submit" className="button button-primary button-sm" style={{ justifySelf: 'start' }}>
              Post update →
            </button>
          </form>
        )}

        {updates.length === 0 ? (
          <EmptyState title="No timeline updates yet" description="Milestones, demos, and progress notes posted by the team will appear here." />
        ) : (
          <TimelineList
            items={updates.map((upd) => {
              const updAuthor = profilesById.get(upd.author_id)
              return {
                id: upd.id,
                content: (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div className="post-card-meta">
                      <span className={getUpdateTypeClass(upd.update_type)}>{getUpdateTypeLabel(upd.update_type)}</span>
                      <strong>{updAuthor ? updAuthor.display_name : 'Team member'}</strong>
                      <span>· {new Date(upd.created_at).toLocaleDateString()}</span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: 18 }}>{upd.title}</h3>
                    <p className="post-body-full" style={{ fontSize: 14 }}>{upd.body}</p>
                    {(user?.id === upd.author_id || isOwner) && (
                      <button type="button" className="auth-link-btn" style={{ fontSize: 12, color: 'var(--status-danger)', justifySelf: 'start' }} onClick={() => { void handleDeleteUpdate(upd.id) }}>
                        Delete
                      </button>
                    )}
                  </div>
                ),
              }
            })}
          />
        )}
      </div>
        </div>

        {/* Sticky 4-col Meta & Actions Rail */}
        <aside data-glass="" className="nw-col-4 case-study-aside" aria-label="Project details and links">
          <div style={{ display: 'grid', gap: 8 }}>
            <span className="eyebrow" style={{ margin: 0 }}>Project links</span>
            <div style={{ display: 'grid', gap: 8 }}>
              {isSafeHttpUrl(project.demo_url) && (
                <a href={project.demo_url} target="_blank" rel="noreferrer" className="nw-glass-btn nw-glass-btn-primary" data-glass="">
                  Live demo ↗
                </a>
              )}
              {isSafeHttpUrl(project.source_url) && (
                <a href={project.source_url} target="_blank" rel="noreferrer" className="nw-glass-btn" data-glass="">
                  Source code ↗
                </a>
              )}
              {author && (
                <Link to={`/members/${author.slug}`} className="nw-glass-btn nw-glass-btn-ghost" data-glass="">
                  Lead profile →
                </Link>
              )}
            </div>
          </div>

          {project.technologies && project.technologies.length > 0 && (
            <div style={{ display: 'grid', gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>Stack &amp; tools</span>
              <div className="tag-list">
                {project.technologies.map((tech) => (
                  <span key={tech} className="tag">{tech}</span>
                ))}
              </div>
            </div>
          )}

          {project.roles_needed && project.roles_needed.length > 0 && (
            <div style={{ display: 'grid', gap: 8 }}>
              <span className="eyebrow" style={{ margin: 0 }}>Roles needed</span>
              <div className="tag-list">
                {project.roles_needed.map((role) => (
                  <span key={role} className="tag tag-amber">{role}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 12.5, color: 'var(--text-muted)' }}>
            Team size: <strong style={{ color: 'var(--text-primary)' }}>{linkedMembers.length + staticMembers.length || 1}</strong> · Timeline updates: <strong style={{ color: 'var(--text-primary)' }}>{updates.length}</strong>
          </div>
        </aside>
      </div>
    </section>
  )
}

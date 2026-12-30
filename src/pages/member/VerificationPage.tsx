import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import EmptyState from '../../components/ui/EmptyState'
import { FileDropzone } from '../../components/ui/FormControls'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabase, supabaseIsConfigured } from '../../lib/supabase'
import {
  createVerificationSignedUrl,
  fetchMyVerificationRequests,
  submitVerificationRequest,
  uploadVerificationEvidence,
  type VerificationEvidenceType,
  type VerificationLevel,
  type VerificationRequestRow,
} from '../../lib/trustAdminApi'

type VerificationPageProps = {
  user: User | null
}

const EVIDENCE_OPTIONS: { value: VerificationEvidenceType; label: string; hint: string }[] = [
  { value: 'college_id', label: 'College / University ID', hint: 'Optional — redact sensitive numbers if you prefer.' },
  { value: 'github_portfolio', label: 'GitHub / Portfolio screenshot', hint: 'Show account ownership or shipped work.' },
  { value: 'work_email', label: 'Work / Institution proof', hint: 'Screenshot of confirmation or affiliation.' },
  { value: 'organization_doc', label: 'Organization verification doc', hint: 'Letterhead, club page, or official proof.' },
  { value: 'community_vouch', label: 'Community vouch / event proof', hint: 'Screenshot of workshop/hackathon participation.' },
  { value: 'other', label: 'Other supporting evidence', hint: 'Any clear proof of identity or contribution.' },
]

function statusTagClass(status: VerificationRequestRow['status']): string {
  if (status === 'approved') return 'tag tag-green'
  if (status === 'rejected') return 'tag tag-terracotta'
  return 'tag tag-amber'
}

export default function VerificationPage({ user }: VerificationPageProps) {
  const [requests, setRequests] = useState<VerificationRequestRow[]>([])
  const [requestedLevel, setRequestedLevel] = useState<VerificationLevel>('profile_verified')
  const [evidenceType, setEvidenceType] = useState<VerificationEvidenceType>('college_id')
  const [file, setFile] = useState<File | null>(null)
  const [notes, setNotes] = useState('')
  const [isLoading, setIsLoading] = useState(supabaseIsConfigured)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [previewBusyId, setPreviewBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const userId = user?.id

  useEffect(() => {
    if (!userId || !supabaseIsConfigured) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    fetchMyVerificationRequests(userId)
      .then((rows) => {
        if (active) setRequests(rows)
      })
      .catch((caught) => {
        if (active) setError(getBackendErrorMessage(caught, 'Could not load your verification history.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [userId])

  if (!user) {
    return (
      <section className="page-shell wrap">
        <EmptyState
          title="Sign in to request verification"
          description="Submit private supporting evidence to earn a Verified Member or Verified Organization badge."
          action={<Link to="/signin" className="button button-primary button-sm" style={{ marginTop: 8 }}>Sign in →</Link>}
        />
      </section>
    )
  }

  const hasPending = requests.some((r) => r.status === 'pending')
  const selectedEvidence = EVIDENCE_OPTIONS.find((opt) => opt.value === evidenceType)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!user || hasPending) return
    if (!file) {
      setError('Please attach a JPEG, PNG, or PDF evidence file (max 5 MB).')
      return
    }

    setIsSubmitting(true)
    setError('')
    setNotice('')

    let uploadedPath: string | null = null
    try {
      uploadedPath = await uploadVerificationEvidence(user.id, file)
      const created = await submitVerificationRequest({
        userId: user.id,
        requestedLevel,
        evidenceType,
        evidencePath: uploadedPath,
        notes,
      })
      setRequests((prev) => [created, ...prev])
      setFile(null)
      setNotes('')
      setNotice('Verification request submitted. Your file is stored privately for admin review only.')
    } catch (caught) {
      if (uploadedPath && supabase) {
        await supabase.storage.from('verification-docs').remove([uploadedPath]).catch(() => undefined)
      }
      setError(getBackendErrorMessage(caught, 'Could not submit your verification request.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handlePreview(request: VerificationRequestRow) {
    setPreviewBusyId(request.id)
    setError('')
    const win = window.open('', '_blank', 'noopener,noreferrer')
    try {
      const url = await createVerificationSignedUrl(request.evidence_path, 120)
      if (win) win.location.href = url
      else setNotice('Popup blocked. Please allow popups for this site to view your evidence file.')
    } catch (caught) {
      win?.close()
      setError(getBackendErrorMessage(caught, 'Could not open your private evidence file.'))
    } finally {
      setPreviewBusyId(null)
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Trust & verification"
        title="Request a verification badge."
        description="Evidence is uploaded to a strictly private bucket. Public visitors and other members can never access your documents — only you and administrators can view them via short-lived signed links."
        tone="green"
        stats={[
          { value: requests.length, label: 'Total requests' },
          { value: requests.filter((r) => r.status === 'pending').length, label: 'Pending review' },
          { value: requests.filter((r) => r.status === 'approved').length, label: 'Approved' },
        ]}
        actions={<Link to="/profile/edit" className="button button-secondary button-sm">Edit profile →</Link>}
      />

      {error && <p className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</p>}
      {notice && <p className="alert alert-success" role="status" style={{ marginBottom: 16 }}>{notice}</p>}

      <div className="community-layout inbox-layout">
        <aside data-glass="" className="card inbox-aside" style={{ display: 'grid', gap: 10 }}>
          <p className="eyebrow" style={{ margin: 0 }}>Privacy guarantee</p>
          <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>
            No single document type is mandatory. You can verify with a college ID, GitHub/portfolio proof,
            work affiliation, club letterhead, or community vouch.
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-muted)', fontSize: 13, display: 'grid', gap: 6 }}>
            <li>Stored in private <code>verification-docs</code> bucket</li>
            <li>Accepted formats: JPEG, PNG, PDF (max 5 MB)</li>
            <li>SVG uploads are blocked for security</li>
            <li>Links expire automatically after 2 minutes</li>
          </ul>
        </aside>

        <div className="inbox-main" style={{ display: 'grid', gap: 24 }}>
          <div data-glass="" className="card">
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>New verification request</h2>
            {hasPending ? (
              <p className="alert alert-info">
                You already have a pending verification request under review. You can submit a new one after
                an administrator completes your current review.
              </p>
            ) : (
              <form className="auth-form" onSubmit={(e) => { void handleSubmit(e) }} style={{ marginTop: 12 }}>
                <label className="field-label">
                  <span>Requested badge level</span>
                  <select
                    value={requestedLevel}
                    onChange={(e) => setRequestedLevel(e.target.value as VerificationLevel)}
                  >
                    <option value="profile_verified">Verified Member</option>
                    <option value="org_verified">Verified Organization / Club</option>
                  </select>
                </label>

                <label className="field-label">
                  <span>Evidence type</span>
                  <select
                    value={evidenceType}
                    onChange={(e) => setEvidenceType(e.target.value as VerificationEvidenceType)}
                  >
                    {EVIDENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {selectedEvidence && <span className="field-hint">{selectedEvidence.hint}</span>}
                </label>

                <div className="field-label">
                  <span className="field-label-row">
                    <span>Upload private evidence</span>
                    <span className="field-hint">JPEG, PNG, or PDF · max 5 MB</span>
                  </span>
                  <FileDropzone
                    accept="image/jpeg,image/png,application/pdf"
                    file={file}
                    onSelect={setFile}
                  />
                </div>

                <label className="field-label">
                  <span className="field-label-row">
                    <span>Notes for reviewers (optional)</span>
                    <span className="field-hint">{notes.length}/600</span>
                  </span>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add context such as your GitHub handle, club role, or graduation year."
                  />
                </label>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="button button-primary button-sm" disabled={isSubmitting || !supabaseIsConfigured}>
                    {isSubmitting ? 'Uploading & submitting…' : 'Submit for review'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div>
            <h2 style={{ fontSize: 20, marginBottom: 14 }}>Your requests</h2>
            {isLoading ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <Skeleton variant="row" count={2} />
              </div>
            ) : requests.length === 0 ? (
              <EmptyState
                title="No verification requests yet"
                description="When you submit a request, its review status and administrator notes will appear here."
              />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {requests.map((req) => (
                  <article key={req.id} data-glass="" className="card" style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={statusTagClass(req.status)}>{req.status}</span>
                        <span className="tag tag-cyan">
                          {req.requested_level === 'org_verified' ? 'Verified Organization' : 'Verified Member'}
                        </span>
                        <span className="tag">{req.evidence_type.replace(/_/g, ' ')}</span>
                      </div>
                      <span className="text-muted" style={{ fontSize: 12 }}>
                        Submitted {new Date(req.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {req.notes && <p className="text-secondary" style={{ fontSize: 13.5, margin: 0 }}>{req.notes}</p>}

                    {req.reviewer_note && (
                      <p className="alert alert-info" style={{ margin: 0 }}>
                        <strong>Reviewer note:</strong> {req.reviewer_note}
                      </p>
                    )}

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={previewBusyId === req.id}
                        onClick={() => { void handlePreview(req) }}
                      >
                        {previewBusyId === req.id ? 'Generating link…' : 'Open evidence (2 min link) ↗'}
                      </button>
                      {req.reviewed_at && (
                        <span className="text-muted" style={{ fontSize: 12 }}>
                          Reviewed {new Date(req.reviewed_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

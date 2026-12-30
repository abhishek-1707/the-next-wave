import EmptyState from '../../components/ui/EmptyState'
import type { VerificationRequestRow } from '../../lib/trustAdminApi'

type VerificationTabProps = {
  verifications: VerificationRequestRow[]
  filter: 'pending' | 'all'
  onFilterChange: (next: 'pending' | 'all') => void
  reviewNotes: Record<string, string>
  onReviewNoteChange: (id: string, value: string) => void
  busyId: string | null
  onPreviewEvidence: (req: VerificationRequestRow) => void
  onReview: (req: VerificationRequestRow, decision: 'approved' | 'rejected') => void
}

export default function VerificationTab({
  verifications,
  filter,
  onFilterChange,
  reviewNotes,
  onReviewNoteChange,
  busyId,
  onPreviewEvidence,
  onReview,
}: VerificationTabProps) {
  const pendingCount = verifications.filter((r) => r.status === 'pending').length
  const visible = filter === 'pending'
    ? verifications.filter((r) => r.status === 'pending')
    : verifications

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="filter-bar">
        <button
          type="button"
          className={`filter-chip ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => onFilterChange('pending')}
        >
          Pending ({pendingCount})
        </button>
        <button
          type="button"
          className={`filter-chip ${filter === 'all' ? 'active' : ''}`}
          onClick={() => onFilterChange('all')}
        >
          All ({verifications.length})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No verification requests here"
          description={filter === 'pending' ? 'The verification queue is clear.' : 'No requests have been submitted yet.'}
        />
      ) : (
        visible.map((req) => (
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
                onClick={() => onPreviewEvidence(req)}
              >
                {busyId === `preview-${req.id}` ? 'Opening…' : 'Preview evidence (120s link) ↗'}
              </button>
            </div>

            {req.status === 'pending' ? (
              <div style={{ display: 'grid', gap: 10, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                <label className="sr-only" htmlFor={`rev-note-${req.id}`}>
                  Optional reviewer note
                </label>
                <input
                  id={`rev-note-${req.id}`}
                  type="text"
                  placeholder="Optional reviewer note (shown to member)"
                  maxLength={400}
                  value={reviewNotes[req.id] ?? ''}
                  onChange={(e) => onReviewNoteChange(req.id, e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="button button-primary button-sm"
                    disabled={busyId === req.id}
                    onClick={() => onReview(req, 'approved')}
                  >
                    Approve &amp; verify
                  </button>
                  <button
                    type="button"
                    className="button button-ghost button-sm"
                    disabled={busyId === req.id}
                    onClick={() => onReview(req, 'rejected')}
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
  )
}

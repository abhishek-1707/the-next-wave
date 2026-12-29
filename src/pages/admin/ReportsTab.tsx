import EmptyState from '../../components/ui/EmptyState'
import type { ReportRow, ReportStatus } from '../../lib/trustAdminApi'

type ReportsTabProps = {
  reports: ReportRow[]
  filter: 'open' | 'all'
  onFilterChange: (next: 'open' | 'all') => void
  busyId: string | null
  onAction: (report: ReportRow, status: ReportStatus) => void
}

export default function ReportsTab({
  reports,
  filter,
  onFilterChange,
  busyId,
  onAction,
}: ReportsTabProps) {
  const openCount = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length
  const visible = filter === 'open'
    ? reports.filter((r) => r.status === 'open' || r.status === 'reviewing')
    : reports

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="filter-bar">
        <button
          type="button"
          className={`filter-chip ${filter === 'open' ? 'active' : ''}`}
          onClick={() => onFilterChange('open')}
        >
          Open / Reviewing ({openCount})
        </button>
        <button
          type="button"
          className={`filter-chip ${filter === 'all' ? 'active' : ''}`}
          onClick={() => onFilterChange('all')}
        >
          All ({reports.length})
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No reports to review"
          description={filter === 'open' ? 'Everything looks clean right now.' : 'No community reports submitted yet.'}
        />
      ) : (
        visible.map((report) => (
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
                  onClick={() => onAction(report, 'reviewing')}
                >
                  Mark reviewing
                </button>
              )}
              {report.status !== 'resolved' && (
                <button
                  type="button"
                  className="button button-primary button-sm"
                  disabled={busyId === report.id}
                  onClick={() => onAction(report, 'resolved')}
                >
                  Resolve
                </button>
              )}
              {report.status !== 'dismissed' && (
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  disabled={busyId === report.id}
                  onClick={() => onAction(report, 'dismissed')}
                >
                  Dismiss
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  )
}

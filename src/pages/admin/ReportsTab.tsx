import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import Tabs from '../../components/ui/Tabs'
import type { ReportRow, ReportStatus } from '../../lib/trustAdminApi'

type ReportsTabProps = {
  reports: ReportRow[]
  filter: 'open' | 'all'
  onFilterChange: (next: 'open' | 'all') => void
  busyId: string | null
  onAction: (report: ReportRow, status: ReportStatus) => void
}

function reportBadgeTone(status: ReportStatus): 'ok' | 'neutral' | 'warn' {
  if (status === 'resolved') return 'ok'
  if (status === 'dismissed') return 'neutral'
  return 'warn'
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

  function renderActions(report: ReportRow) {
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {report.status !== 'reviewing' && (
          <button type="button" className="button button-secondary button-sm" disabled={busyId === report.id} onClick={() => onAction(report, 'reviewing')}>
            Reviewing
          </button>
        )}
        {report.status !== 'resolved' && (
          <button type="button" className="button button-primary button-sm" disabled={busyId === report.id} onClick={() => onAction(report, 'resolved')}>
            Resolve
          </button>
        )}
        {report.status !== 'dismissed' && (
          <button type="button" className="button button-ghost button-sm" disabled={busyId === report.id} onClick={() => onAction(report, 'dismissed')}>
            Dismiss
          </button>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Tabs
        ariaLabel="Filter reports"
        value={filter}
        onChange={onFilterChange}
        items={[
          { value: 'open', label: 'Open / Reviewing', count: openCount },
          { value: 'all', label: 'All reports', count: reports.length },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState
          title="No reports to review"
          description={filter === 'open' ? 'Everything looks clean right now.' : 'No community reports submitted yet.'}
        />
      ) : (
        <DataTable
          caption="Moderation reports table"
          rows={visible}
          getRowKey={(r) => r.id}
          columns={[
            { key: 'status', header: 'Status', render: (r) => <Badge tone={reportBadgeTone(r.status)}>{r.status}</Badge> },
            { key: 'reason', header: 'Reason', render: (r) => (
              <div style={{ display: 'grid', gap: 4 }}>
                <Badge>{r.reason.replace(/_/g, ' ')}</Badge>
                {r.details && <span className="text-muted" style={{ fontSize: 12 }}>{r.details}</span>}
              </div>
            ) },
            { key: 'target', header: 'Target', render: (r) => (
              <div style={{ display: 'grid', gap: 2 }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{r.target_type}</span>
                <code style={{ fontSize: 11.5 }}>{r.target_id}</code>
              </div>
            ) },
            { key: 'created', header: 'Created', render: (r) => <span className="mono text-muted" style={{ fontSize: 12 }}>{new Date(r.created_at).toLocaleDateString()}</span> },
            { key: 'actions', header: 'Actions', render: renderActions },
          ]}
          renderMobileCard={(report) => (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <Badge tone={reportBadgeTone(report.status)}>{report.status}</Badge>
                <Badge>{report.reason.replace(/_/g, ' ')}</Badge>
                <Badge>{report.target_type}</Badge>
              </div>
              <code style={{ fontSize: 11.5 }}>{report.target_id}</code>
              {report.details && <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>{report.details}</p>}
              {renderActions(report)}
            </div>
          )}
        />
      )}
    </div>
  )
}

import Badge from '../../components/ui/Badge'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import type { AuditLogRow } from '../../lib/trustAdminApi'

type AuditLogTabProps = {
  auditLogs: AuditLogRow[]
}

export default function AuditLogTab({ auditLogs }: AuditLogTabProps) {
  if (auditLogs.length === 0) {
    return (
      <EmptyState
        title="No audit log entries yet"
        description="Moderator and administrator actions will be recorded here automatically."
      />
    )
  }

  return (
    <DataTable
      caption="Append-only administrator and moderator audit log"
      rows={auditLogs}
      getRowKey={(log) => log.id}
      columns={[
        { key: 'action', header: 'Action', render: (log) => <Badge tone="accent">{log.action}</Badge> },
        { key: 'target', header: 'Target', render: (log) => (
          <div style={{ display: 'grid', gap: 2 }}>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{log.target_type}</span>
            <code style={{ fontSize: 11.5 }}>{log.target_id}</code>
          </div>
        ) },
        { key: 'actor', header: 'Actor', render: (log) => <code style={{ fontSize: 12 }}>{log.actor_id ? `${log.actor_id.slice(0, 8)}…` : 'system'}</code> },
        { key: 'meta', header: 'Metadata', render: (log) => {
          const text = Object.keys(log.metadata ?? {}).length > 0 ? JSON.stringify(log.metadata) : '—'
          return (
            <span
              className="text-muted mono"
              title={text}
              style={{
                display: 'block',
                maxWidth: 260,
                fontSize: 11.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {text}
            </span>
          )
        } },
        { key: 'time', header: 'Timestamp', render: (log) => (
          <span className="mono text-muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
            {new Date(log.created_at).toLocaleString()}
          </span>
        ) },
      ]}
      renderMobileCard={(log) => {
        const metaText = Object.keys(log.metadata ?? {}).length > 0 ? JSON.stringify(log.metadata) : ''
        return (
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <Badge tone="accent">{log.action}</Badge>
              <Badge>{log.target_type}</Badge>
            </div>
            <code style={{ fontSize: 11.5, overflowWrap: 'anywhere' }}>{log.target_id}</code>
            <span className="mono text-muted" style={{ fontSize: 11.5 }}>
              Actor: {log.actor_id ? `${log.actor_id.slice(0, 8)}…` : 'system'}
            </span>
            {metaText && (
              <span className="mono text-muted" style={{ fontSize: 11, overflowWrap: 'anywhere' }}>
                {metaText}
              </span>
            )}
            <span className="mono text-muted" style={{ fontSize: 11.5 }}>
              {new Date(log.created_at).toLocaleString()}
            </span>
          </div>
        )
      }}
    />
  )
}

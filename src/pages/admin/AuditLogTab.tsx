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
    <div style={{ display: 'grid', gap: 10 }}>
      {auditLogs.map((log) => (
        <article
          key={log.id}
          className="card"
          style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}
        >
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
      ))}
    </div>
  )
}

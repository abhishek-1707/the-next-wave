import { Link } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import type { OrganizationRow } from '../../lib/ecosystemApi'

type OrganizationsTabProps = {
  organizations: OrganizationRow[]
  busyId: string | null
  onToggleVerified: (org: OrganizationRow) => void
  onDelete: (id: string) => void
}

export default function OrganizationsTab({
  organizations,
  busyId,
  onToggleVerified,
  onDelete,
}: OrganizationsTabProps) {
  if (organizations.length === 0) {
    return (
      <EmptyState
        title="No organizations yet"
        description="Organizations created by members will appear here for verification."
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {organizations.map((org) => (
        <article
          key={org.id}
          className="card"
          style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
        >
          <div style={{ display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong>{org.name}</strong>
              <span className="tag tag-cyan">{org.org_type}</span>
              <span className={org.is_verified ? 'tag tag-green' : 'tag'}>
                {org.is_verified ? 'Verified' : 'Unverified'}
              </span>
            </div>
            <span className="text-muted" style={{ fontSize: 12.5 }}>
              <Link to={`/organizations/${org.slug}`} className="text-link" style={{ fontSize: 12.5 }}>
                /organizations/{org.slug} ↗
              </Link>
              {org.location ? ` · ${org.location}` : ''}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={org.is_verified ? 'button button-secondary button-sm' : 'button button-primary button-sm'}
              disabled={busyId === `org-${org.id}`}
              onClick={() => onToggleVerified(org)}
            >
              {org.is_verified ? 'Revoke verification' : 'Verify org'}
            </button>
            <button
              type="button"
              className="button button-ghost button-sm"
              disabled={busyId === `del-org-${org.id}`}
              onClick={() => onDelete(org.id)}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}

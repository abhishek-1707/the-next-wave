import type { Dispatch, FormEvent, SetStateAction } from 'react'
import EmptyState from '../../components/ui/EmptyState'
import type { NewOpportunityInput, OpportunityRow } from '../../lib/ecosystemApi'

type OpportunitiesTabProps = {
  opportunities: OpportunityRow[]
  form: NewOpportunityInput
  setForm: Dispatch<SetStateAction<NewOpportunityInput>>
  topicsInput: string
  setTopicsInput: (value: string) => void
  busyId: string | null
  onCreate: (e: FormEvent) => void
  onDelete: (id: string) => void
}

export default function OpportunitiesTab({
  opportunities,
  form,
  setForm,
  topicsInput,
  setTopicsInput,
  busyId,
  onCreate,
  onDelete,
}: OpportunitiesTabProps) {
  return (
    <div className="admin-split-2">
      <form className="card auth-form" onSubmit={onCreate}>
        <h2 style={{ fontSize: 20, margin: 0 }}>Post opportunity</h2>
        <label className="field-label">
          <span>Title</span>
          <input required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
        </label>
        <label className="field-label">
          <span>Organization name</span>
          <input required value={form.organization_name} onChange={(e) => setForm((p) => ({ ...p, organization_name: e.target.value }))} />
        </label>
        <div className="grid-2" style={{ gap: 10 }}>
          <label className="field-label">
            <span>Type</span>
            <select value={form.opportunity_type} onChange={(e) => setForm((p) => ({ ...p, opportunity_type: e.target.value as NewOpportunityInput['opportunity_type'] }))}>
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
            <select value={form.work_mode} onChange={(e) => setForm((p) => ({ ...p, work_mode: e.target.value as NewOpportunityInput['work_mode'] }))}>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </label>
        </div>
        <label className="field-label">
          <span>Official source URL</span>
          <input type="url" required placeholder="https://…" value={form.source_url} onChange={(e) => setForm((p) => ({ ...p, source_url: e.target.value }))} />
        </label>
        <label className="field-label">
          <span>Description</span>
          <textarea rows={2} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        </label>
        <label className="field-label">
          <span>Topics (comma-separated)</span>
          <input value={topicsInput} onChange={(e) => setTopicsInput(e.target.value)} placeholder="Open Source, Web Dev" />
        </label>
        <div className="grid-2" style={{ gap: 10 }}>
          <label className="field-label">
            <span>Deadline (optional)</span>
            <input type="date" value={form.deadline ?? ''} onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value || null }))} />
          </label>
          <label className="field-label">
            <span>Stipend / pay (optional)</span>
            <input value={form.stipend_or_pay} onChange={(e) => setForm((p) => ({ ...p, stipend_or_pay: e.target.value }))} />
          </label>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm((p) => ({ ...p, is_featured: e.target.checked }))} />
          <span>Feature on /opportunities</span>
        </label>
        <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-opp'}>
          {busyId === 'create-opp' ? 'Publishing…' : 'Publish opportunity'}
        </button>
      </form>

      <div style={{ display: 'grid', gap: 10 }}>
        <h3 style={{ fontSize: 18, margin: 0 }}>Listed opportunities ({opportunities.length})</h3>
        {opportunities.length === 0 ? (
          <EmptyState title="No opportunities listed yet" description="Post an internship, fellowship, or open-source program using the form." />
        ) : opportunities.map((op) => (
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
              onClick={() => onDelete(op.id)}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

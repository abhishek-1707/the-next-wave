import type { Dispatch, FormEvent, SetStateAction } from 'react'
import EmptyState from '../../components/ui/EmptyState'
import type {
  AdminEventRow,
  AdminResourceRow,
  NewAdminEventInput,
  NewAdminResourceInput,
} from '../../lib/trustAdminApi'

type HubsTabProps = {
  events: AdminEventRow[]
  resources: AdminResourceRow[]
  eventForm: NewAdminEventInput
  setEventForm: Dispatch<SetStateAction<NewAdminEventInput>>
  resourceForm: NewAdminResourceInput
  setResourceForm: Dispatch<SetStateAction<NewAdminResourceInput>>
  busyId: string | null
  onCreateEvent: (e: FormEvent) => void
  onDeleteEvent: (id: string) => void
  onCreateResource: (e: FormEvent) => void
  onDeleteResource: (id: string) => void
}

export default function HubsTab({
  events,
  resources,
  eventForm,
  setEventForm,
  resourceForm,
  setResourceForm,
  busyId,
  onCreateEvent,
  onDeleteEvent,
  onCreateResource,
  onDeleteResource,
}: HubsTabProps) {
  return (
    <div style={{ display: 'grid', gap: 28 }}>
      <div className="admin-split-2">
        <form className="card auth-form" onSubmit={onCreateEvent}>
          <h2 style={{ fontSize: 20, margin: 0 }}>Create event</h2>
          <label className="field-label">
            <span>Title</span>
            <input
              required
              value={eventForm.title}
              onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))}
            />
          </label>
          <label className="field-label">
            <span>Description</span>
            <textarea
              rows={2}
              value={eventForm.description}
              onChange={(e) => setEventForm((p) => ({ ...p, description: e.target.value }))}
            />
          </label>
          <div className="grid-2" style={{ gap: 10 }}>
            <label className="field-label">
              <span>Type</span>
              <select
                value={eventForm.event_type}
                onChange={(e) => setEventForm((p) => ({ ...p, event_type: e.target.value as NewAdminEventInput['event_type'] }))}
              >
                <option value="hackathon">Hackathon</option>
                <option value="workshop">Workshop</option>
                <option value="webinar">Webinar</option>
                <option value="meetup">Meetup</option>
                <option value="competition">Competition</option>
                <option value="community_session">Community session</option>
                <option value="mentorship">Mentorship</option>
              </select>
            </label>
            <label className="field-label">
              <span>Format</span>
              <select
                value={eventForm.format}
                onChange={(e) => setEventForm((p) => ({ ...p, format: e.target.value as NewAdminEventInput['format'] }))}
              >
                <option value="online">Online</option>
                <option value="in_person">In person</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </label>
          </div>
          <label className="field-label">
            <span>Registration URL (optional)</span>
            <input
              type="url"
              placeholder="https://…"
              value={eventForm.registration_url ?? ''}
              onChange={(e) => setEventForm((p) => ({ ...p, registration_url: e.target.value }))}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={eventForm.is_featured}
              onChange={(e) => setEventForm((p) => ({ ...p, is_featured: e.target.checked }))}
            />
            <span>Feature at top of /events</span>
          </label>
          <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-event'}>
            {busyId === 'create-event' ? 'Publishing…' : 'Publish event'}
          </button>
        </form>

        <form className="card auth-form" onSubmit={onCreateResource}>
          <h2 style={{ fontSize: 20, margin: 0 }}>Add learning resource</h2>
          <label className="field-label">
            <span>Title</span>
            <input
              required
              value={resourceForm.title}
              onChange={(e) => setResourceForm((p) => ({ ...p, title: e.target.value }))}
            />
          </label>
          <label className="field-label">
            <span>Description</span>
            <textarea
              rows={2}
              value={resourceForm.description}
              onChange={(e) => setResourceForm((p) => ({ ...p, description: e.target.value }))}
            />
          </label>
          <div className="grid-2" style={{ gap: 10 }}>
            <label className="field-label">
              <span>Topic</span>
              <input
                required
                value={resourceForm.topic}
                onChange={(e) => setResourceForm((p) => ({ ...p, topic: e.target.value }))}
              />
            </label>
            <label className="field-label">
              <span>Level</span>
              <select
                value={resourceForm.level}
                onChange={(e) => setResourceForm((p) => ({ ...p, level: e.target.value as NewAdminResourceInput['level'] }))}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="All levels">All levels</option>
              </select>
            </label>
          </div>
          <label className="field-label">
            <span>Resource URL</span>
            <input
              type="url"
              required
              placeholder="https://…"
              value={resourceForm.url}
              onChange={(e) => setResourceForm((p) => ({ ...p, url: e.target.value }))}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={resourceForm.is_featured}
              onChange={(e) => setResourceForm((p) => ({ ...p, is_featured: e.target.checked }))}
            />
            <span>Feature in /learn</span>
          </label>
          <button type="submit" className="button button-primary button-sm" disabled={busyId === 'create-resource'}>
            {busyId === 'create-resource' ? 'Saving…' : 'Add resource'}
          </button>
        </form>
      </div>

      <div className="admin-split-2">
        <div style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: 18, margin: 0 }}>Published events ({events.length})</h3>
          {events.length === 0 ? (
            <EmptyState title="No events yet" description="Use the form above to publish your first event." />
          ) : events.map((ev) => (
            <div key={ev.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <strong>{ev.title}</strong>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  {ev.event_type} · {ev.status}
                </div>
              </div>
              <button
                type="button"
                className="button button-ghost button-sm"
                disabled={busyId === `del-event-${ev.id}`}
                onClick={() => onDeleteEvent(ev.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ fontSize: 18, margin: 0 }}>Learning resources ({resources.length})</h3>
          {resources.length === 0 ? (
            <EmptyState title="No learning resources yet" description="Use the form above to add a curated resource." />
          ) : resources.map((res) => (
            <div key={res.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <strong>{res.title}</strong>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  {res.topic} · {res.level}
                </div>
              </div>
              <button
                type="button"
                className="button button-ghost button-sm"
                disabled={busyId === `del-res-${res.id}`}
                onClick={() => onDeleteResource(res.id)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

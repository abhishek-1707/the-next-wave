import { Link } from 'react-router-dom'
import { STARTER_EVENTS } from '../data/communityContent'

export default function EventsPage() {
  return (
    <section className="page-shell wrap">
      <div className="page-top-bar">
        <div className="page-intro">
          <p className="eyebrow" style={{ color: 'var(--accent-terracotta)' }}>Events &amp; hackathons</p>
          <h1>Build together on a deadline.</h1>
          <p>
            Join workshops, project-building sessions, and open hackathons. Form a team with Next Wave members,
            ship a working prototype, and share what you learned afterward.
          </p>
        </div>
        <Link to="/collaborate" className="button button-secondary button-sm">
          Co-host an event →
        </Link>
      </div>

      <div className="grid-3">
        {STARTER_EVENTS.map((event) => (
          <article key={event.title} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="tag-list">
              <span className="tag tag-terracotta">{event.type}</span>
              <span className="tag">{event.format}</span>
            </div>
            <h3>{event.title}</h3>
            <p>{event.description}</p>
            <div style={{ marginTop: 'auto', paddingTop: 10 }}>
              {event.internal ? (
                <Link to={event.url} className="button button-secondary button-sm">
                  {event.cta} →
                </Link>
              ) : (
                <a href={event.url} target="_blank" rel="noreferrer" className="button button-primary button-sm">
                  {event.cta} ↗
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      <div className="prose-panel" style={{ marginTop: 32, maxWidth: '100%' }}>
        <div>
          <p className="eyebrow">Coming in Phase 2</p>
          <h2>Live community event calendar &amp; RSVPs</h2>
          <p>
            We are moving curated community events, registration deadlines, and member RSVPs directly into
            Supabase so organizers and leads can post upcoming workshops and hackathons right here. In the
            meantime, reach out to our leads on the <Link to="/collaborate" className="text-link">Collaborate page</Link> to
            announce an event or find a hackathon team.
          </p>
        </div>
      </div>
    </section>
  )
}

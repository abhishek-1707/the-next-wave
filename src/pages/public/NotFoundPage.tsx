import { Link } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'

export default function NotFoundPage() {
  return (
    <section className="page-shell wrap">
      <div className="page-intro" style={{ marginBottom: 24 }}>
        <p className="eyebrow" style={{ color: 'var(--accent-amber)' }}>Error 404</p>
        <h1>Page not found.</h1>
        <p>The link you followed may have moved or no longer exists. Use global search (Ctrl+K) or jump to one of the hubs below.</p>
      </div>
      <EmptyState
        title="Let’s get you back on track"
        description="Explore active discussions, member profiles, projects, and upcoming events."
        action={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
            <Link to="/" className="button button-primary button-sm">Back to home →</Link>
            <Link to="/community" className="button button-secondary button-sm">Community</Link>
            <Link to="/projects" className="button button-secondary button-sm">Projects</Link>
            <Link to="/events" className="button button-ghost button-sm">Events</Link>
          </div>
        }
      />
    </section>
  )
}

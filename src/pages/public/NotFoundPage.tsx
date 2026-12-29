import { Link } from 'react-router-dom'
import EmptyState from '../../components/ui/EmptyState'
import PageHeader from '../../components/ui/PageHeader'

export default function NotFoundPage() {
  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Error 404"
        title="Page not found."
        description="The link you followed may have moved or no longer exists. Use global search (Ctrl+K) or jump back into one of our community spaces."
        tone="amber"
      />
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

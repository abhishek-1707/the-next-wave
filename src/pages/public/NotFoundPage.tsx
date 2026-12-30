import { Link } from 'react-router-dom'
import TextReveal from '../../components/motion/TextReveal'

export default function NotFoundPage() {
  return (
    <section className="wrap spatial-404">
      <span className="spatial-404-code" aria-hidden="true">404</span>
      <h1>
        <TextReveal>Page not found.</TextReveal>
      </h1>
      <p>
        The link you followed may have moved or no longer exists. Jump back into active projects,
        discussions, or press Ctrl+K to search anywhere across The Next Wave.
      </p>
      <div className="open-hero-actions">
        <Link to="/" data-glass="" className="nw-glass-btn nw-glass-btn-primary">Back to home →</Link>
        <Link to="/community" data-glass="" className="nw-glass-btn">Community</Link>
        <Link to="/projects" data-glass="" className="nw-glass-btn nw-glass-btn-ghost">Projects</Link>
      </div>
    </section>
  )
}

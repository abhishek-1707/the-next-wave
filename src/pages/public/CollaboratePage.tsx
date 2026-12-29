import { Link } from 'react-router-dom'
import { COLLABORATION_WAYS, CONTACT_LEADS, getActiveCommunityChannels } from '../../data'

export default function CollaboratePage() {
  const channels = getActiveCommunityChannels()
  return (
    <section className="page-shell wrap">
      <div className="page-intro">
        <p className="eyebrow">Open to collaboration</p>
        <h1>We grow faster together.</h1>
        <p>
          We welcome other communities, colleges, companies, startups, mentors, and individuals who want to
          learn, share real problems, and build working solutions with us.
        </p>
      </div>

      <div className="detail-section">
        <h2 style={{ marginBottom: 18 }}>Ways to work with us</h2>
        <div className="grid-3">
          {COLLABORATION_WAYS.map((item) => (
            <article key={item.number} className="card card-accent-top">
              <span className="card-num">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="detail-section" id="contacts">
        <p className="eyebrow eyebrow-amber">Contact our leads</p>
        <h2 style={{ marginBottom: 18 }}>Get in touch</h2>
        <div className="grid-2">
          {CONTACT_LEADS.map((lead) => (
            <article key={lead.name} className="card card-amber-top">
              <span className="tag tag-cyan" style={{ marginBottom: 12 }}>{lead.role}</span>
              <h3 style={{ fontSize: 22 }}>{lead.name}</h3>
              <p>{lead.focus}</p>
            </article>
          ))}
        </div>
        {channels.length > 0 && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            {channels.map((ch) => (
              <a
                key={ch.label}
                href={ch.href}
                target={ch.href.startsWith('mailto:') ? undefined : '_blank'}
                rel={ch.href.startsWith('mailto:') ? undefined : 'noreferrer'}
                className="button button-secondary button-sm"
              >
                {ch.label} {ch.href.startsWith('mailto:') ? '' : '↗'}
              </a>
            ))}
          </div>
        )}
        <p className="text-muted" style={{ marginTop: 18, fontSize: 13.5 }}>
          Prefer to dive right in?{' '}
          <Link to="/signup" className="text-link">Create a member account</Link> and share what you want to learn or build.
        </p>
      </div>
    </section>
  )
}

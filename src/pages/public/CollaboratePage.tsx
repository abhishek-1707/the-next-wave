import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import { COLLABORATION_WAYS, CONTACT_LEADS, getActiveCommunityChannels } from '../../data'

export default function CollaboratePage() {
  const channels = getActiveCommunityChannels()
  const emailChannel = channels.find((ch) => ch.href.startsWith('mailto:'))
  const emailAddress = emailChannel ? emailChannel.href.replace(/^mailto:/, '') : ''
  const [copied, setCopied] = useState(false)

  async function copyEmail() {
    if (!emailAddress) return
    try {
      await navigator.clipboard.writeText(emailAddress)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Fallback mailto remains visible
    }
  }

  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Open to collaboration"
        title="Partner with us. Build with us."
        description="We welcome colleges, clubs, startups, companies, mentors, and individuals who want to run workshops, share real problem statements, and build working solutions together."
        tone="amber"
        bannerImage="/banner-events.jpg"
        bannerAlt="Community demo night and collaborative workshop"
        stats={[
          { value: '05', label: 'collaboration tracks' },
          { value: '02', label: 'community leads' },
          { value: 'Open', label: 'colleges & startups' },
        ]}
        actions={
          <>
            <a href="#contacts" className="button button-primary button-sm">Contact leads →</a>
            {emailAddress && (
              <button type="button" className="button button-secondary button-sm" onClick={() => { void copyEmail() }}>
                {copied ? '✓ Email copied' : emailAddress}
              </button>
            )}
          </>
        }
      />

      <div className="detail-section">
        <p className="eyebrow">Tracks</p>
        <h2 style={{ marginBottom: 16 }}>Ways to work with us</h2>
        <div className="grid-3">
          {COLLABORATION_WAYS.map((item) => (
            <article key={item.number} className="numbered-tile">
              <span className="numbered-tile-idx">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="detail-section" id="contacts">
        <p className="eyebrow eyebrow-amber">Contact our leads</p>
        <h2 style={{ marginBottom: 16 }}>Get in touch</h2>
        <div className="grid-2">
          {CONTACT_LEADS.map((lead, idx) => (
            <article key={lead.name} className="team-lead-card">
              <div className={`avatar-circle avatar-tone-${idx % 5}`} aria-hidden="true">
                {lead.name.charAt(0)}
              </div>
              <div>
                <strong>{lead.name}</strong>
                <span className="team-lead-role">{lead.role}</span>
                <p>{lead.focus}</p>
              </div>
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

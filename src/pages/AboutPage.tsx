import { Link } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import {
  COMMUNITY,
  COMMUNITY_ROLES,
  CORE_BELIEFS,
  GOALS,
  MEMBER_JOURNEY,
  MEMBER_OFFERINGS,
  WORKING_RULES,
} from '../data/communityContent'

export default function AboutPage() {
  return (
    <section className="page-shell wrap">
      <div className="hero" style={{ paddingTop: 12, paddingBottom: 44 }}>
        <div>
          <p className="eyebrow">About {COMMUNITY.name}</p>
          <h1>{COMMUNITY.tagline}</h1>
          <p className="hero-sub">{COMMUNITY.intro}</p>
          <p className="hero-sub" style={{ color: 'var(--text-muted)', fontSize: 15 }}>{COMMUNITY.audience}</p>
          <div className="hero-actions" style={{ marginTop: 22 }}>
            <Link to="/signup" className="button button-primary">Join the community →</Link>
            <Link to="/collaborate" className="button button-secondary">Partner with us</Link>
          </div>
        </div>
        <div style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
          <BrandLogo variant="full-lg" />
        </div>
      </div>

      {/* Vision & Mission */}
      <div className="grid-2" style={{ marginBottom: 48 }}>
        <article className="card card-accent-top">
          <p className="eyebrow">Vision</p>
          <h3>Real skills. Real proof.</h3>
          <p>{COMMUNITY.vision}</p>
        </article>
        <article className="card card-amber-top">
          <p className="eyebrow eyebrow-amber">Mission</p>
          <h3>From real problems to working solutions.</h3>
          <p>{COMMUNITY.mission}</p>
        </article>
      </div>

      {/* Core Beliefs */}
      <div className="detail-section">
        <p className="eyebrow eyebrow-amber">What we believe</p>
        <h2 style={{ marginBottom: 18 }}>Four ideas that shape how we work</h2>
        <div className="grid-4">
          {CORE_BELIEFS.map((belief) => (
            <article key={belief.number} className="card">
              <span className="card-num">{belief.number}</span>
              <h3>{belief.title}</h3>
              <p>{belief.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Goals */}
      <div className="detail-section">
        <p className="eyebrow">Our goals</p>
        <h2 style={{ marginBottom: 18 }}>What we are building toward</h2>
        <div className="grid-3">
          {GOALS.map((goal) => (
            <article key={goal.title} className="card card-accent-top">
              <h3>{goal.title}</h3>
              <p>{goal.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Offerings */}
      <div className="detail-section" id="offerings">
        <p className="eyebrow eyebrow-amber">What we provide to members</p>
        <h2 style={{ marginBottom: 18 }}>12 ways the community helps you grow</h2>
        <div className="grid-3">
          {MEMBER_OFFERINGS.map((item) => (
            <article key={item.title} className="card">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Member Journey */}
      <div className="detail-section">
        <p className="eyebrow">How we work</p>
        <h2 style={{ marginBottom: 18 }}>The member journey</h2>
        <div className="journey-grid">
          {MEMBER_JOURNEY.map((item) => (
            <article key={item.step} className="journey-step">
              <div className="journey-step-num">{item.step}</div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Working rules */}
      <div className="detail-section">
        <p className="eyebrow eyebrow-amber">Our working rules</p>
        <h2 style={{ marginBottom: 18 }}>How teams stay healthy and effective</h2>
        <div className="grid-2">
          {WORKING_RULES.map((rule) => (
            <article key={rule.number} className="card card-amber-top">
              <span className="card-num">{rule.number}</span>
              <h3>{rule.title}</h3>
              <p>{rule.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Community structure */}
      <div className="detail-section" id="structure">
        <p className="eyebrow">Community structure</p>
        <h2 style={{ marginBottom: 18 }}>Roles that keep the wave moving</h2>
        <div className="grid-3">
          {COMMUNITY_ROLES.map((item) => (
            <article key={item.role} className="card">
              <span className={`tag tag-${item.tone}`} style={{ marginBottom: 12 }}>
                {item.role}
              </span>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

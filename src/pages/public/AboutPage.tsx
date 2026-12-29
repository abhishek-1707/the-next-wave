import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import {
  COMMUNITY,
  COMMUNITY_ROLES,
  CORE_BELIEFS,
  GOALS,
  MEMBER_JOURNEY,
  MEMBER_OFFERINGS,
  WORKING_RULES,
} from '../../data'

export default function AboutPage() {
  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow={`About ${COMMUNITY.name}`}
        title={COMMUNITY.tagline}
        description={`${COMMUNITY.intro} ${COMMUNITY.audience}`}
        bannerImage="/banner-community.jpg"
        bannerAlt="Members of The Next Wave collaborating in a sunlit studio"
        stats={[
          { value: '04', label: 'core beliefs' },
          { value: '12', label: 'member offerings' },
          { value: '09', label: 'community roles' },
          { value: 'All levels', label: 'open to everyone' },
        ]}
        actions={
          <>
            <Link to="/signup" className="button button-primary">Join the community →</Link>
            <Link to="/collaborate" className="button button-secondary">Partner with us</Link>
          </>
        }
      />

      {/* Vision & Mission */}
      <div className="grid-2" style={{ marginBottom: 42 }}>
        <article className="numbered-tile">
          <span className="numbered-tile-idx">VISION</span>
          <h3>Real skills. Real proof.</h3>
          <p>{COMMUNITY.vision}</p>
        </article>
        <article className="numbered-tile">
          <span className="numbered-tile-idx" style={{ color: 'var(--accent-amber)' }}>MISSION</span>
          <h3>From real problems to working solutions.</h3>
          <p>{COMMUNITY.mission}</p>
        </article>
      </div>

      {/* Core Beliefs */}
      <div className="detail-section">
        <p className="eyebrow eyebrow-amber">What we believe</p>
        <h2 style={{ marginBottom: 16 }}>Four ideas that shape how we work</h2>
        <div className="grid-4">
          {CORE_BELIEFS.map((belief) => (
            <article key={belief.number} className="numbered-tile">
              <span className="numbered-tile-idx">{belief.number}</span>
              <h3>{belief.title}</h3>
              <p>{belief.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Goals */}
      <div className="detail-section">
        <p className="eyebrow">Our goals</p>
        <h2 style={{ marginBottom: 16 }}>What we are building toward</h2>
        <div className="grid-3">
          {GOALS.map((goal, idx) => (
            <article key={goal.title} className="numbered-tile">
              <span className="numbered-tile-idx">{String(idx + 1).padStart(2, '0')}</span>
              <h3>{goal.title}</h3>
              <p>{goal.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Offerings */}
      <div className="detail-section" id="offerings">
        <p className="eyebrow eyebrow-amber">What we provide to members</p>
        <h2 style={{ marginBottom: 16 }}>12 ways the community helps you grow</h2>
        <div className="grid-3">
          {MEMBER_OFFERINGS.map((item, idx) => (
            <article key={item.title} className="numbered-tile">
              <span className="numbered-tile-idx">{String(idx + 1).padStart(2, '0')}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Member Journey */}
      <div className="detail-section">
        <p className="eyebrow">How we work</p>
        <h2 style={{ marginBottom: 16 }}>The member journey</h2>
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
        <h2 style={{ marginBottom: 16 }}>How teams stay healthy and effective</h2>
        <div className="grid-2">
          {WORKING_RULES.map((rule) => (
            <article key={rule.number} className="numbered-tile">
              <span className="numbered-tile-idx" style={{ color: 'var(--accent-amber)' }}>{rule.number}</span>
              <h3>{rule.title}</h3>
              <p>{rule.text}</p>
            </article>
          ))}
        </div>
      </div>

      {/* Community structure */}
      <div className="detail-section" id="structure">
        <p className="eyebrow">Community structure</p>
        <h2 style={{ marginBottom: 16 }}>Roles that keep the wave moving</h2>
        <div className="grid-3">
          {COMMUNITY_ROLES.map((item) => (
            <article key={item.role} className="card">
              <span className={`tag tag-${item.tone}`} style={{ marginBottom: 10 }}>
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

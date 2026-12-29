import { Link } from 'react-router-dom'
import { ParallaxBand, Reveal, StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import Badge from '../../components/ui/Badge'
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
        bannerAlt="Members of The Next Wave collaborating in a studio"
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
      <Reveal>
        <div className="nw-grid" style={{ marginBottom: 48 }}>
          <article className="nw-col-6 numbered-tile nw-card-spotlight">
            <span className="numbered-tile-idx">VISION</span>
            <h3>Real skills. Real proof.</h3>
            <p>{COMMUNITY.vision}</p>
          </article>
          <article className="nw-col-6 numbered-tile nw-card-spotlight">
            <span className="numbered-tile-idx">MISSION</span>
            <h3>From real problems to working solutions.</h3>
            <p>{COMMUNITY.mission}</p>
          </article>
        </div>
      </Reveal>

      {/* Core Beliefs */}
      <div className="detail-section">
        <p className="eyebrow">What we believe</p>
        <h2 style={{ marginBottom: 18 }}>Four ideas that shape how we work</h2>
        <StaggerGroup className="grid-4">
          {CORE_BELIEFS.map((belief) => (
            <StaggerItem key={belief.number}>
              <article className="numbered-tile" style={{ height: '100%' }}>
                <span className="numbered-tile-idx">{belief.number}</span>
                <h3>{belief.title}</h3>
                <p>{belief.text}</p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>

      {/* Goals */}
      <div className="detail-section">
        <p className="eyebrow">Our goals</p>
        <h2 style={{ marginBottom: 18 }}>What we are building toward</h2>
        <StaggerGroup className="grid-3">
          {GOALS.map((goal, idx) => (
            <StaggerItem key={goal.title}>
              <article className="numbered-tile" style={{ height: '100%' }}>
                <span className="numbered-tile-idx">{String(idx + 1).padStart(2, '0')}</span>
                <h3>{goal.title}</h3>
                <p>{goal.text}</p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>

      {/* Offerings */}
      <div className="detail-section" id="offerings">
        <p className="eyebrow">What we provide to members</p>
        <h2 style={{ marginBottom: 18 }}>12 ways the community helps you grow</h2>
        <ParallaxBand offset={10}>
          <StaggerGroup className="grid-3">
            {MEMBER_OFFERINGS.map((item, idx) => (
              <StaggerItem key={item.title}>
                <article className="numbered-tile" style={{ height: '100%' }}>
                  <span className="numbered-tile-idx">{String(idx + 1).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </ParallaxBand>
      </div>

      {/* Member Journey */}
      <div className="detail-section">
        <p className="eyebrow">How we work</p>
        <h2 style={{ marginBottom: 18 }}>The member journey</h2>
        <StaggerGroup className="journey-grid">
          {MEMBER_JOURNEY.map((item) => (
            <StaggerItem key={item.step}>
              <article className="journey-step" style={{ height: '100%' }}>
                <div className="journey-step-num">{item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>

      {/* Working rules */}
      <div className="detail-section">
        <p className="eyebrow">Our working rules</p>
        <h2 style={{ marginBottom: 18 }}>How teams stay healthy and effective</h2>
        <StaggerGroup className="grid-2">
          {WORKING_RULES.map((rule) => (
            <StaggerItem key={rule.number}>
              <article className="numbered-tile" style={{ height: '100%' }}>
                <span className="numbered-tile-idx">{rule.number}</span>
                <h3>{rule.title}</h3>
                <p>{rule.text}</p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>

      {/* Community structure */}
      <div className="detail-section" id="structure">
        <p className="eyebrow">Community structure</p>
        <h2 style={{ marginBottom: 18 }}>Roles that keep the wave moving</h2>
        <StaggerGroup className="grid-3">
          {COMMUNITY_ROLES.map((item) => (
            <StaggerItem key={item.role}>
              <article className="nw-card" style={{ height: '100%', display: 'grid', gap: 10, alignContent: 'start' }}>
                <Badge tone="accent">{item.role}</Badge>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>{item.description}</p>
              </article>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  )
}

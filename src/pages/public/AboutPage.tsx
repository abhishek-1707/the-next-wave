import { Link } from 'react-router-dom'
import { Reveal, StaggerGroup, StaggerItem } from '../../components/motion/MotionPrimitives'
import PageHeader from '../../components/ui/PageHeader'
import SectionHeader from '../../components/ui/SectionHeader'
import TimelineList from '../../components/ui/TimelineList'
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
      <div className="editorial-flow">
        {/* Borderless Manifesto Hero (zero cartoon banner, zero box) */}
        <PageHeader
          eyebrow={`About ${COMMUNITY.name}`}
          title={COMMUNITY.tagline}
          description={`${COMMUNITY.intro} ${COMMUNITY.audience}`}
          stats={[
            { value: '04', label: 'core beliefs' },
            { value: '12', label: 'offerings' },
            { value: '09', label: 'roles' },
          ]}
          actions={
            <>
              <Link to="/signup" data-glass="" className="nw-glass-btn nw-glass-btn-primary">Join the community →</Link>
              <Link to="/collaborate" data-glass="" className="nw-glass-btn">Partner with us</Link>
            </>
          }
        />

        {/* Open Vision & Mission Pull-Quotes */}
        <Reveal>
          <div className="pull-quote-split">
            <div className="pull-quote">
              <span className="eyebrow" style={{ margin: 0 }}>Vision</span>
              <h2>Real skills. Real proof.</h2>
              <p>{COMMUNITY.vision}</p>
            </div>
            <div className="pull-quote">
              <span className="eyebrow" style={{ margin: 0 }}>Mission</span>
              <h2>From real problems to working solutions.</h2>
              <p>{COMMUNITY.mission}</p>
            </div>
          </div>
        </Reveal>

        {/* 4 Core Beliefs — Open Numeral Strip */}
        <div>
          <SectionHeader eyebrow="What we believe" title="Four ideas that shape how we work" />
          <StaggerGroup className="belief-strip">
            {CORE_BELIEFS.map((belief) => (
              <StaggerItem key={belief.number}>
                <div className="belief-item">
                  <span className="belief-num">{belief.number}</span>
                  <h3>{belief.title}</h3>
                  <p>{belief.text}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Goals — Asymmetric 4/8 Editorial Split */}
        <div className="nw-grid" style={{ alignItems: 'start' }}>
          <div className="nw-col-4">
            <SectionHeader
              eyebrow="Our goals"
              title="What we are building toward"
              description="Practical outcomes that turn curiosity into verifiable engineering proof."
            />
          </div>
          <div className="nw-col-8">
            <StaggerGroup className="editorial-stack">
              {GOALS.map((goal, idx) => (
                <StaggerItem key={goal.title}>
                  <div className="type-index-row" style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                    <span className="type-index-num">{String(idx + 1).padStart(2, '0')}</span>
                    <div>
                      <h3>{goal.title}</h3>
                      <p>{goal.text}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </div>

        {/* Member Journey — Scroll-Linked Vertical Spine */}
        <div className="nw-grid" style={{ alignItems: 'start' }}>
          <div className="nw-col-5">
            <SectionHeader
              eyebrow="How we work"
              title="The member journey"
              description="Every builder enters at their own level and moves forward by shipping real work alongside peers."
            />
          </div>
          <div className="nw-col-7">
            <TimelineList
              items={MEMBER_JOURNEY.map((item) => ({
                id: item.step,
                content: (
                  <>
                    <span className="eyebrow" style={{ margin: 0 }}>Step {item.step}</span>
                    <h3 style={{ margin: 0, fontSize: 21 }}>{item.title}</h3>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14.5, maxWidth: '52ch' }}>
                      {item.text}
                    </p>
                  </>
                ),
              }))}
            />
          </div>
        </div>

        {/* 12 Member Offerings — 3-Col Hairline Index */}
        <div id="offerings">
          <SectionHeader eyebrow="What we provide" title="12 ways the community helps you grow" />
          <StaggerGroup className="role-index-grid">
            {MEMBER_OFFERINGS.map((item, idx) => (
              <StaggerItem key={item.title}>
                <div className="role-index-item" style={{ height: '100%' }}>
                  <span className="type-index-num" style={{ paddingTop: 0 }}>{String(idx + 1).padStart(2, '0')}</span>
                  <strong>{item.title}</strong>
                  <p>{item.text}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Working Rules — Open Typographic Pairs */}
        <div>
          <SectionHeader eyebrow="Working rules" title="How teams stay healthy and effective" />
          <StaggerGroup className="type-index-grid">
            {WORKING_RULES.map((rule) => (
              <StaggerItem key={rule.number}>
                <div className="type-index-row">
                  <span className="type-index-num">{rule.number}</span>
                  <div>
                    <h3>{rule.title}</h3>
                    <p>{rule.text}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>

        {/* Community Roles — Minimal Left-Accent Index (zero boxes!) */}
        <div id="structure">
          <SectionHeader eyebrow="Community structure" title="Roles that keep the wave moving" />
          <StaggerGroup className="role-index-grid">
            {COMMUNITY_ROLES.map((item) => (
              <StaggerItem key={item.role}>
                <div className="role-index-item">
                  <strong>{item.role}</strong>
                  <p>{item.description}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </div>
    </section>
  )
}

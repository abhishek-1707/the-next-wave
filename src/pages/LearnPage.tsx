import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LEARNING_RESOURCES } from '../data/communityContent'

export default function LearnPage() {
  const [topicFilter, setTopicFilter] = useState('All')

  const topics = useMemo(() => {
    const unique = new Set(LEARNING_RESOURCES.map((item) => item.topic))
    return ['All', ...unique]
  }, [])

  const visible = useMemo(() => {
    if (topicFilter === 'All') return LEARNING_RESOURCES
    return LEARNING_RESOURCES.filter((item) => item.topic === topicFilter)
  }, [topicFilter])

  const featured = LEARNING_RESOURCES.find((r) => r.featured)

  return (
    <section className="page-shell wrap">
      <div className="page-top-bar">
        <div className="page-intro">
          <p className="eyebrow">Learning hub</p>
          <h1>Curated paths for real building.</h1>
          <p>
            Instead of locking learning behind heavy courses, Next Wave curates high-signal free resources,
            roadmaps, and DSA practice so members can learn the basics and start shipping faster.
          </p>
        </div>
        <Link to="/projects" className="button button-secondary button-sm">
          Apply it in a project →
        </Link>
      </div>

      {featured && (
        <div
          className="collab-banner"
          style={{ marginBottom: 32, gridTemplateColumns: '1fr auto', alignItems: 'center' }}
        >
          <div>
            <span className="tag tag-amber" style={{ marginBottom: 12 }}>Featured DSA roadmap</span>
            <h2>{featured.title}</h2>
            <p style={{ marginBottom: 0 }}>{featured.description}</p>
          </div>
          <a href={featured.url} target="_blank" rel="noreferrer" className="button button-primary">
            Open DSA sheet ↗
          </a>
        </div>
      )}

      <div className="chip-bar" role="group" aria-label="Filter learning resources by topic" style={{ marginBottom: 22 }}>
        {topics.map((topic) => (
          <button
            key={topic}
            type="button"
            className={`filter-chip ${topicFilter === topic ? 'active' : ''}`}
            onClick={() => setTopicFilter(topic)}
          >
            {topic}
          </button>
        ))}
      </div>

      <div className="grid-3">
        {visible.map((resource) => (
          <article key={resource.title} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="tag-list">
              <span className="tag tag-cyan">{resource.topic}</span>
              <span className="tag">{resource.level}</span>
            </div>
            <h3>{resource.title}</h3>
            <p>{resource.description}</p>
            <div style={{ marginTop: 'auto', paddingTop: 10 }}>
              <a href={resource.url} target="_blank" rel="noreferrer" className="text-link">
                Open resource ↗
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

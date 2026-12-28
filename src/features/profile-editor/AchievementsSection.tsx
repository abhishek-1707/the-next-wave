import type { AchievementDraft } from './types'

type AchievementsSectionProps = {
  achievements: AchievementDraft[]
  onAddAchievement: () => void
  onRemoveAchievement: (index: number) => void
  onUpdateAchievement: <K extends keyof AchievementDraft>(index: number, field: K, value: AchievementDraft[K]) => void
}

export default function AchievementsSection({
  achievements,
  onAddAchievement,
  onRemoveAchievement,
  onUpdateAchievement,
}: AchievementsSectionProps) {
  return (
    <section className="form-section" id="builder-achievements">
      <div className="form-section-title">
        <span>03</span>
        <div>
          <h2>Achievements &amp; milestones</h2>
          <p>Awards, certificates, hackathon finishes, or learning milestones with optional proof links.</p>
        </div>
      </div>

      {achievements.map((item, index) => (
        <div className="repeat-entry" key={`achievement-${index}`}>
          <div className="repeat-entry-heading">
            <span>MILESTONE {String(index + 1).padStart(2, '0')}</span>
            {achievements.length > 1 && (
              <button type="button" className="remove-btn" onClick={() => onRemoveAchievement(index)}>
                Remove
              </button>
            )}
          </div>

          <label className="field-label">
            Title
            <input
              className="field-input"
              maxLength={120}
              value={item.title}
              onChange={(e) => onUpdateAchievement(index, 'title', e.target.value)}
              placeholder="e.g. Finalist at Smart India Hackathon"
            />
          </label>

          <label className="field-label">
            Details
            <textarea
              className="field-textarea"
              rows={2}
              maxLength={350}
              value={item.description}
              onChange={(e) => onUpdateAchievement(index, 'description', e.target.value)}
              placeholder="Context, team result, or what you learned."
            />
          </label>

          <div className="form-grid-2">
            <label className="field-label">
              Date
              <input
                className="field-input"
                type="date"
                value={item.occurredOn}
                onChange={(e) => onUpdateAchievement(index, 'occurredOn', e.target.value)}
              />
            </label>
            <label className="field-label">
              Evidence URL (optional)
              <input
                className="field-input"
                type="url"
                value={item.evidenceUrl}
                onChange={(e) => onUpdateAchievement(index, 'evidenceUrl', e.target.value)}
                placeholder="https://certificate-or-link…"
              />
            </label>
          </div>
        </div>
      ))}

      <button type="button" className="add-entry" onClick={onAddAchievement}>
        + Add another milestone
      </button>
    </section>
  )
}

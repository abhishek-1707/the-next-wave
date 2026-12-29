import { useState, type ChangeEvent } from 'react'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { removePublicStorageUrl, uploadAchievementEvidence } from '../../lib/storageApi'
import type { AchievementDraft } from './types'

type AchievementsSectionProps = {
  achievements: AchievementDraft[]
  userId?: string
  onAddAchievement: () => void
  onRemoveAchievement: (index: number) => void
  onUpdateAchievement: <K extends keyof AchievementDraft>(index: number, field: K, value: AchievementDraft[K]) => void
}

export default function AchievementsSection({
  achievements,
  userId,
  onAddAchievement,
  onRemoveAchievement,
  onUpdateAchievement,
}: AchievementsSectionProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({})

  async function handleFileSelect(index: number, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !userId) return

    const previousUrl = achievements[index]?.evidenceUrl || ''
    setUploadingIndex(index)
    setUploadErrors((curr) => ({ ...curr, [index]: '' }))

    try {
      const publicUrl = await uploadAchievementEvidence(userId, file)
      onUpdateAchievement(index, 'evidenceUrl', publicUrl)
      if (previousUrl && previousUrl !== publicUrl) {
        void removePublicStorageUrl('achievement-evidence', previousUrl)
      }
    } catch (caught) {
      setUploadErrors((curr) => ({
        ...curr,
        [index]: getBackendErrorMessage(caught, 'Could not upload evidence file.'),
      }))
    } finally {
      setUploadingIndex(null)
    }
  }

  function handleClearEvidence(index: number) {
    const previousUrl = achievements[index]?.evidenceUrl || ''
    onUpdateAchievement(index, 'evidenceUrl', '')
    setUploadErrors((curr) => ({ ...curr, [index]: '' }))
    if (previousUrl) {
      void removePublicStorageUrl('achievement-evidence', previousUrl)
    }
  }

  return (
    <section className="form-section" id="builder-achievements">
      <div className="form-section-title">
        <span>03</span>
        <div>
          <h2>Achievements &amp; milestones</h2>
          <p>Awards, certificates, hackathon finishes, or learning milestones with optional proof links or uploads.</p>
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

          <div className="field-label">
            <span>Upload certificate or proof (optional)</span>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {userId ? (
                <label className="button button-secondary button-sm" style={{ cursor: uploadingIndex === index ? 'wait' : 'pointer' }}>
                  {uploadingIndex === index ? 'Uploading…' : item.evidenceUrl ? 'Replace file' : 'Upload JPEG/PNG/WebP/PDF'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    style={{ display: 'none' }}
                    disabled={uploadingIndex === index}
                    onChange={(e) => { void handleFileSelect(index, e) }}
                  />
                </label>
              ) : (
                <span className="text-secondary" style={{ fontSize: 13 }}>
                  Sign in to upload proof files (up to 5 MB). You can still paste an external URL above.
                </span>
              )}
              {item.evidenceUrl && (
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => handleClearEvidence(index)}
                >
                  Clear proof
                </button>
              )}
            </div>
            <span className="text-secondary" style={{ fontSize: 12 }}>
              Max 5 MB (JPEG, PNG, WebP, or PDF). Uploaded proof files are public on your profile — never upload private IDs here (use Verification instead).
            </span>
            {uploadErrors[index] && (
              <p className="alert alert-error" role="alert" style={{ marginTop: 6 }}>{uploadErrors[index]}</p>
            )}
          </div>
        </div>
      ))}

      <button type="button" className="add-entry" onClick={onAddAchievement}>
        + Add another milestone
      </button>
    </section>
  )
}

import { useState, type ChangeEvent } from 'react'
import { COMMUNITY_TOPICS } from '../../data'
import { isSafeHttpUrl } from '../../lib/format'
import { removePublicStorageUrl, uploadAvatarImage } from '../../lib/storageApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import type { ProfileVisibility } from '../../lib/types'
import type { PortfolioDraft } from './types'

type AboutSectionProps = {
  draft: PortfolioDraft
  userId?: string
  onChange: <K extends keyof PortfolioDraft>(field: K, value: PortfolioDraft[K]) => void
}

export default function AboutSection({ draft, userId, onChange }: AboutSectionProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !userId) return

    setIsUploading(true)
    setUploadError('')
    const previousUrl = draft.avatarUrl
    try {
      const publicUrl = await uploadAvatarImage(userId, file)
      onChange('avatarUrl', publicUrl)
      if (previousUrl && previousUrl !== publicUrl) {
        void removePublicStorageUrl('avatars', previousUrl).catch(() => {})
      }
    } catch (caught) {
      setUploadError(getBackendErrorMessage(caught, 'Could not upload profile photo.'))
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <section className="form-section">
      <div className="form-section-title">
        <span>01</span>
        <div>
          <h2>About you</h2>
          <p>Introduce yourself to peers, collaborators, and mentors.</p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div className="avatar-circle avatar-circle-lg" aria-hidden="true">
          {isSafeHttpUrl(draft.avatarUrl) ? (
            <img src={draft.avatarUrl} alt={draft.name || 'Profile avatar'} />
          ) : (
            draft.name.trim() ? draft.name.trim().charAt(0).toUpperCase() : 'Y'
          )}
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {userId ? (
              <label className="button button-secondary button-sm" style={{ cursor: isUploading ? 'not-allowed' : 'pointer' }}>
                {isUploading ? 'Uploading…' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={(e) => { void handleAvatarChange(e) }}
                />
              </label>
            ) : (
              <span className="field-hint">Sign in to upload a profile photo.</span>
            )}
            {draft.avatarUrl && (
              <button
                type="button"
                className="remove-btn"
                onClick={() => onChange('avatarUrl', '')}
              >
                Remove
              </button>
            )}
          </div>
          <span className="field-hint">JPEG, PNG, or WebP up to 2 MB. Auto-compressed to WebP.</span>
          {uploadError && <p className="alert alert-error" role="alert" style={{ padding: '6px 10px', fontSize: 12.5 }}>{uploadError}</p>}
        </div>
      </div>

      <div className="form-grid-2">
        <label className="field-label">
          <span className="field-label-row">
            <span>Your name</span>
            <span className="field-hint">Required</span>
          </span>
          <input
            className="field-input"
            required
            maxLength={70}
            value={draft.name}
            onChange={(e) => onChange('name', e.target.value)}
            placeholder="e.g. Alex Morgan"
          />
        </label>

        <label className="field-label">
          Primary role
          <select
            className="field-select"
            value={draft.memberRole}
            onChange={(e) => onChange('memberRole', e.target.value)}
          >
            <option value="learner">Learner</option>
            <option value="builder">Builder / Developer</option>
            <option value="designer">Designer</option>
            <option value="hardware">Hardware / Robotics</option>
            <option value="founder">Founder / Entrepreneur</option>
            <option value="mentor">Mentor</option>
          </select>
        </label>
      </div>

      <label className="field-label">
        Headline
        <input
          className="field-input"
          maxLength={100}
          value={draft.headline}
          onChange={(e) => onChange('headline', e.target.value)}
          placeholder="e.g. Full-stack builder exploring AI & embedded systems"
        />
      </label>

      <label className="field-label">
        <span className="field-label-row">
          <span>Short bio</span>
          <span className="field-hint">{draft.bio.length}/500</span>
        </span>
        <textarea
          className="field-textarea"
          rows={4}
          maxLength={500}
          value={draft.bio}
          onChange={(e) => onChange('bio', e.target.value)}
          placeholder="What are you learning, building, or excited to collaborate on?"
        />
      </label>

      <div className="form-grid-2">
        <label className="field-label">
          <span className="field-label-row">
            <span>Skills</span>
            <span className="field-hint">Comma-separated</span>
          </span>
          <input
            className="field-input"
            maxLength={180}
            value={draft.skills}
            onChange={(e) => onChange('skills', e.target.value)}
            placeholder="React, Python, Figma, Arduino"
          />
        </label>

        <label className="field-label">
          <span className="field-label-row">
            <span>Interests / topics</span>
            <span className="field-hint">Comma-separated</span>
          </span>
          <input
            className="field-input"
            maxLength={180}
            value={draft.interests}
            onChange={(e) => onChange('interests', e.target.value)}
            placeholder={COMMUNITY_TOPICS.slice(0, 3).map((t) => t.name).join(', ')}
          />
        </label>
      </div>

      <div className="form-grid-2">
        <label className="field-label">
          Profile visibility
          <select
            className="field-select"
            value={draft.visibility}
            onChange={(e) => onChange('visibility', e.target.value as ProfileVisibility)}
          >
            <option value="public">Public (anyone can view)</option>
            <option value="members">Members only (signed-in users)</option>
            <option value="private">Private (only you)</option>
          </select>
        </label>

        <label className="field-label">
          GitHub URL
          <input
            className="field-input"
            type="url"
            value={draft.github}
            onChange={(e) => onChange('github', e.target.value)}
            placeholder="https://github.com/username"
          />
        </label>
      </div>

      <div className="form-grid-2">
        <label className="field-label">
          LinkedIn URL
          <input
            className="field-input"
            type="url"
            value={draft.linkedin}
            onChange={(e) => onChange('linkedin', e.target.value)}
            placeholder="https://linkedin.com/in/username"
          />
        </label>
        <label className="field-label">
          Personal website
          <input
            className="field-input"
            type="url"
            value={draft.website}
            onChange={(e) => onChange('website', e.target.value)}
            placeholder="https://yoursite.com"
          />
        </label>
      </div>
    </section>
  )
}

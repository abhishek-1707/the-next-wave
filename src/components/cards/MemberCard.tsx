import { Link } from 'react-router-dom'
import { isSafeHttpUrl, type PublicProfile } from '../../lib/communityApi'
import VerificationBadge from '../ui/VerificationBadge'

type MemberCardProps = {
  profile: PublicProfile
  projectCount?: number
}

export default function MemberCard({ profile, projectCount }: MemberCardProps) {
  const initial = profile.display_name.trim().charAt(0).toUpperCase() || 'M'
  const roleLabel = profile.member_role ? profile.member_role.replace(/_/g, ' ') : 'member'

  return (
    <Link to={`/members/${profile.slug}`} className="member-card">
      <div className="member-card-head">
        <div className="avatar-circle" aria-hidden="true">
          {isSafeHttpUrl(profile.avatar_url) ? (
            <img src={profile.avatar_url} alt={profile.display_name} />
          ) : (
            initial
          )}
        </div>
        <div className="member-card-identity">
          <h3>{profile.display_name}</h3>
          <small style={{ textTransform: 'capitalize' }}>{roleLabel}</small>
        </div>
        <VerificationBadge level={profile.verification_level} />
      </div>

      {profile.headline && <p className="member-card-headline">{profile.headline}</p>}
      {profile.bio && <p className="member-card-bio">{profile.bio}</p>}

      {profile.skills.length > 0 && (
        <div className="tag-list" aria-label="Skills">
          {profile.skills.slice(0, 5).map((skill) => (
            <span key={skill} className="tag">{skill}</span>
          ))}
          {profile.skills.length > 5 && <span className="tag">+{profile.skills.length - 5}</span>}
        </div>
      )}

      <div className="member-card-foot">
        <span>{typeof projectCount === 'number' ? `${projectCount} project${projectCount === 1 ? '' : 's'}` : `@${profile.slug}`}</span>
        <span style={{ color: 'var(--wave-cyan)', fontWeight: 600 }}>View profile →</span>
      </div>
    </Link>
  )
}

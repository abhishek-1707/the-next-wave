import { Link } from 'react-router-dom'
import { WORKING_RULES, getActiveCommunityChannels } from '../../data'

export function GuidelinesPage() {
  return (
    <section className="page-shell wrap">
      <div className="page-intro">
        <p className="eyebrow">Community guidelines</p>
        <h1>How we learn and build together.</h1>
        <p>Every member — beginner or experienced — deserves a respectful, practical place to grow.</p>
      </div>

      <div className="prose-panel">
        <div>
          <h2>Core working rules</h2>
          <ul>
            {WORKING_RULES.map((rule) => (
              <li key={rule.number}>
                <strong>{rule.title}:</strong> {rule.text}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Fair credit &amp; honesty</h2>
          <ul>
            <li>Credit every teammate who contributed to a project and describe roles accurately.</li>
            <li>Never misrepresent someone else’s code, design, or credential as your own.</li>
            <li>Attach evidence links to achievements when possible; self-published items are distinct from verified badges.</li>
          </ul>
        </div>
        <div>
          <h2>Safety &amp; respect</h2>
          <ul>
            <li>Keep mentorship and collaboration professional and safe for everyone.</li>
            <li>Do not spam, harass, or share private personal data belonging to other members.</li>
            <li>If something needs review, reach out to the leadership team on the <Link to="/collaborate#contacts" className="text-link">Collaborate page</Link>.</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

export function PrivacyPage() {
  const emailChannel = getActiveCommunityChannels().find((ch) => ch.href.startsWith('mailto:'))
  return (
    <section className="page-shell wrap">
      <div className="page-intro">
        <p className="eyebrow">Draft legal notice</p>
        <h1>Privacy Policy</h1>
        <p>
          Draft summary pending final human/legal sign-off (effective date, contact email, retention SLA,
          jurisdiction, and minimum age policy to be added before wide public launch).
        </p>
      </div>

      <div className="prose-panel">
        <div>
          <h2>What we store</h2>
          <p>
            When you create an account, Supabase Auth stores your email address and authentication metadata.
            When you participate on The Next Wave, we store the profile fields, skills, projects, team credits,
            achievements, discussions, comments, reactions, bookmarks, RSVPs, learning progress, mentorship
            requests, and notification preferences you choose to submit.
          </p>
        </div>
        <div>
          <h2>Visibility &amp; local drafts</h2>
          <p>
            Published profiles default to public visibility, and you can switch visibility between public,
            members-only, and private inside <strong>/profile/edit</strong>. Unsaved portfolio drafts are stored
            locally in your browser under <code>nextwave_portfolio_draft_v1</code> until you publish them.
          </p>
        </div>
        <div>
          <h2>Uploaded files &amp; verification evidence</h2>
          <p>
            Profile avatars, project images, event banners, and achievement evidence images are stored in public
            CDN buckets — anyone with the direct image URL may access them even if you later change profile
            visibility. Identity or affiliation verification documents uploaded at{' '}
            <strong>/app/verification</strong> are stored in a strictly private bucket (<code>verification-docs</code>),
            accessible only to you and authorized administrators via short-lived (2-minute) signed links.
          </p>
        </div>
        <div>
          <h2>Third-party services we rely on</h2>
          <ul>
            <li><strong>Supabase:</strong> Authentication, PostgreSQL database, and file storage.</li>
            <li><strong>Vercel:</strong> Website hosting, edge request logs, and cookieless Web Analytics / Speed Insights.</li>
            <li><strong>Google Fonts:</strong> Serves the Inter and Space Grotesk typography.</li>
          </ul>
        </div>
        <div>
          <h2>Contact &amp; deletion requests</h2>
          <p>
            For privacy, correction, or account/data-deletion requests, contact our community leads listed on the{' '}
            <Link to="/collaborate#contacts" className="text-link">Collaborate page</Link>
            {emailChannel ? (
              <>
                {' '}or email{' '}
                <a href={emailChannel.href} className="text-link">
                  {emailChannel.href.replace(/^mailto:/, '')}
                </a>
              </>
            ) : null}
            .
          </p>
        </div>
      </div>
    </section>
  )
}

export function TermsPage() {
  return (
    <section className="page-shell wrap">
      <div className="page-intro">
        <p className="eyebrow">Draft legal notice</p>
        <h1>Terms of Service</h1>
        <p>
          Draft terms pending final human/legal sign-off (effective date, governing jurisdiction, and formal
          contact email to be added before wide public launch).
        </p>
      </div>

      <div className="prose-panel">
        <div>
          <h2>Using The Next Wave</h2>
          <p>
            You agree to provide accurate information, keep your account credentials safe, and follow our{' '}
            <Link to="/guidelines" className="text-link">Community Guidelines</Link>.
          </p>
        </div>
        <div>
          <h2>Your content &amp; ownership</h2>
          <p>
            You retain ownership of the projects, descriptions, and materials you publish. By publishing them
            publicly, you allow The Next Wave to display them on community pages so peers and partners can
            discover your work.
          </p>
        </div>
        <div>
          <h2>Verification &amp; moderation</h2>
          <p>
            Verification badges and moderator/admin privileges are granted solely by authorized community
            reviewers. We may hide or remove content that violates safety rules, copies others’ work without
            credit, or contains harmful links.
          </p>
        </div>
        <div>
          <h2>External links</h2>
          <p>
            Event and learning pages link to external websites (such as Devpost, MLH, takeUforward, and MDN).
            We are not responsible for third-party content or terms.
          </p>
        </div>
      </div>
    </section>
  )
}

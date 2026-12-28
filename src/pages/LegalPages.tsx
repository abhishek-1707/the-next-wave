import { Link } from 'react-router-dom'
import { WORKING_RULES } from '../data/communityContent'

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
  return (
    <section className="page-shell wrap">
      <div className="page-intro">
        <p className="eyebrow">Draft legal notice</p>
        <h1>Privacy Policy</h1>
        <p>Draft summary — review and finalize before large-scale public launch.</p>
      </div>

      <div className="prose-panel">
        <div>
          <h2>What we store</h2>
          <p>
            When you create an account, Supabase Auth stores your email address and authentication metadata.
            When you publish your profile, The Next Wave stores the bio, skills, projects, team contributions,
            and achievements you choose to submit.
          </p>
        </div>
        <div>
          <h2>Visibility &amp; control</h2>
          <p>
            Your profile defaults to public visibility once published, and you can switch visibility between
            public, members-only, and private (after the Phase 1 database migration is applied). Local browser
            drafts stay on your device until you sign in and publish.
          </p>
        </div>
        <div>
          <h2>Verification evidence</h2>
          <p>
            Future identity or affiliation verification documents will be stored privately and never exposed
            on public profiles or member directories.
          </p>
        </div>
        <div>
          <h2>Contact</h2>
          <p>
            For privacy or data-deletion requests, contact our community leads listed on the{' '}
            <Link to="/collaborate#contacts" className="text-link">Collaborate page</Link>.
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
        <p>Draft terms — review and finalize before large-scale public launch.</p>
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

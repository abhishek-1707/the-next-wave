import { Link } from 'react-router-dom'
import PageHeader from '../../components/ui/PageHeader'
import { WORKING_RULES, getActiveCommunityChannels } from '../../data'

const OPERATOR_NAME = 'The Next Wave — an independent student and builder community'
const EFFECTIVE_DATE = '10 January 2027'
const CONTACT_EMAIL = 'next.waveteam00@gmail.com'

function ContactEmailLink() {
  const emailChannel = getActiveCommunityChannels().find((ch) => ch.href.startsWith('mailto:'))
  const href = emailChannel ? emailChannel.href : `mailto:${CONTACT_EMAIL}`
  const label = emailChannel ? emailChannel.href.replace(/^mailto:/, '') : CONTACT_EMAIL
  return (
    <a href={href} className="text-link">
      {label}
    </a>
  )
}

export function GuidelinesPage() {
  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow="Community guidelines"
        title="How we learn and build together."
        description="Every member — beginner or experienced — deserves a respectful, practical place to grow."
        variant="reading"
      />

      <div className="reading-layout">
        <nav className="reading-toc" aria-label="On this page">
          <span className="eyebrow" style={{ marginBottom: 6 }}>Contents</span>
          <a href="#rules">Core working rules</a>
          <a href="#credit">Fair credit &amp; honesty</a>
          <a href="#safety">Safety &amp; respect</a>
        </nav>

        <div className="reading-prose">
          <div id="rules">
            <h2>Core working rules</h2>
            <ul>
              {WORKING_RULES.map((rule) => (
                <li key={rule.number}>
                  <strong>{rule.title}:</strong> {rule.text}
                </li>
              ))}
            </ul>
          </div>
          <div id="credit">
            <h2>Fair credit &amp; honesty</h2>
            <ul>
              <li>Credit every teammate who contributed to a project and describe roles accurately.</li>
              <li>Never misrepresent someone else’s code, design, or credential as your own.</li>
              <li>Attach evidence links to achievements when possible; self-published items are distinct from verified badges.</li>
            </ul>
          </div>
          <div id="safety">
            <h2>Safety &amp; respect</h2>
            <ul>
              <li>Keep mentorship and collaboration professional and safe for everyone.</li>
              <li>Do not spam, harass, or share private personal data belonging to other members.</li>
              <li>
                If something needs review, email <ContactEmailLink /> or reach out to the leadership team on the{' '}
                <Link to="/collaborate#contacts" className="text-link">Collaborate page</Link>.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export function PrivacyPage() {
  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow={`Privacy notice · Effective ${EFFECTIVE_DATE}`}
        title="Privacy Policy"
        description={`Operated by ${OPERATOR_NAME} (India). Review notice: Written to reflect the current platform accurately; pending qualified legal review regarding verifiable parental consent for members aged 15–17 under India’s DPDP framework before wide public launch.`}
        variant="reading"
        actions={<ContactEmailLink />}
      />

      <div className="reading-layout">
        <nav className="reading-toc" aria-label="On this page">
          <span className="eyebrow" style={{ marginBottom: 6 }}>Sections</span>
          <a href="#p-1">1. Data we collect</a>
          <a href="#p-2">2. How we use data</a>
          <a href="#p-3">3. Sharing &amp; services</a>
          <a href="#p-4">4. Files &amp; verification</a>
          <a href="#p-5">5. Age 15–17 notice</a>
          <a href="#p-6">6. Data retention</a>
          <a href="#p-7">7. Account deletion</a>
          <a href="#p-8">8. Updates &amp; contact</a>
        </nav>

        <div className="reading-prose">
          <div id="p-1">
            <h2>1. Data we collect</h2>
            <ul>
              <li>
                <strong>Account &amp; authentication data:</strong> Email address and authentication metadata
                managed by Supabase Auth when you sign up, sign in, or reset your password.
              </li>
              <li>
                <strong>Profile &amp; community content:</strong> Whatever you choose to submit — display name,
                headline, bio, skills, interests, external links, profile visibility, projects (including cover
                images and team credits), achievements, community posts, comments, reactions, bookmarks,
                event RSVPs, learning progress, project join requests, connections, mentorship requests,
                organization drafts, reports, blocks, and notification preferences.
              </li>
              <li>
                <strong>Verification submissions:</strong> Optional evidence files and reviewer notes submitted at{' '}
                <strong>/app/verification</strong>.
              </li>
              <li>
                <strong>Browser local storage:</strong> Unsaved portfolio drafts (
                <code>nextwave_portfolio_draft_v1</code>) and your onboarding checklist dismissal state (
                <code>nextwave_onboarding_dismissed_v1</code>), stored only on your device.
              </li>
              <li>
                <strong>Operational &amp; performance data:</strong> Standard request/edge logs and cookieless
                Web Analytics and Speed Insights metrics collected by Vercel.
              </li>
            </ul>
          </div>

          <div id="p-2">
            <h2>2. How we use (process) your data</h2>
            <ul>
              <li>Authenticate your account, maintain sessions, and send password-reset or confirmation emails.</li>
              <li>Display member profiles, projects, discussions, and collaboration features according to your visibility setting.</li>
              <li>Power platform search, event RSVPs, learning progress tracking, mentorship matching, and in-app notifications.</li>
              <li>Review verification requests, investigate reports, prevent abuse, and maintain security audit logs.</li>
              <li>Monitor site reliability and performance without invasive ad tracking or cross-site profiling.</li>
            </ul>
          </div>

          <div id="p-3">
            <h2>3. Sharing &amp; third-party services</h2>
            <p>
              We do not sell your personal information. We share or store data only through the service providers
              required to operate The Next Wave and according to the visibility rules you choose:
            </p>
            <ul>
              <li><strong>Supabase:</strong> Authentication, PostgreSQL database, and file storage.</li>
              <li><strong>Vercel:</strong> Hosting, edge request logs, and cookieless Web Analytics / Speed Insights.</li>
              <li><strong>Google Fonts:</strong> Delivers the Inter and Space Grotesk typography (standard browser font requests).</li>
              <li>
                <strong>Community visibility:</strong> Public profiles and posts are visible to visitors and search;
                switching profile visibility in <strong>/profile/edit</strong> limits future profile reads to
                members-only or private.
              </li>
            </ul>
          </div>

          <div id="p-4">
            <h2>4. Uploaded files &amp; private verification documents</h2>
            <p>
              Profile avatars, project cover images, event banners, and achievement evidence files are stored in{' '}
              <strong>public</strong> CDN storage buckets — anyone with the direct URL may access them even if you
              later change your profile visibility. Never upload private IDs to public profile or achievement fields.
            </p>
            <p>
              Verification documents uploaded at <strong>/app/verification</strong> are stored in a strictly{' '}
              <strong>private, access-controlled</strong> bucket (<code>verification-docs</code>). They are not
              publicly readable and may be accessed only by you and authorized administrators through short-lived
              (2-minute) signed links.
            </p>
          </div>

          <div id="p-5">
            <h2>5. Age requirement &amp; users aged 15–17</h2>
            <p>
              The Next Wave is intended for users aged <strong>15 and older</strong>. Under applicable Indian DPDP
              requirements, processing personal data of users aged <strong>15–17</strong> requires verifiable
              parental or lawful-guardian consent.
            </p>
            <p>
              <strong>Current implementation limitation:</strong> Automated age-verification and verifiable
              parental-consent workflows are <strong>not yet implemented</strong> in the sign-up flow. Until those
              safeguards are reviewed and implemented, users aged 15–17 should not register without prior consent
              from a parent or legal guardian, and parents/guardians may contact <ContactEmailLink /> to review or
              request removal of a minor’s data.
            </p>
          </div>

          <div id="p-6">
            <h2>6. Data retention</h2>
            <ul>
              <li>
                Your account and published content are generally retained while your account remains active or until
                you delete content or request account deletion.
              </li>
              <li>
                Verification documents in <code>verification-docs</code> are retained privately only while needed for
                verification review and deleted when no longer required, subject to applicable legal obligations.
              </li>
              <li>
                We retain only data required by applicable law or legitimate security requirements (such as
                append-only moderation and security audit records where necessary to prevent abuse or comply with
                legal obligations).
              </li>
              <li>
                Server and edge logs managed by infrastructure providers (Supabase and Vercel) follow those
                providers’ applicable retention periods.
              </li>
            </ul>
          </div>

          <div id="p-7">
            <h2>7. Account deletion &amp; your choices</h2>
            <p>
              You can edit or remove your projects, achievements, posts, comments, and profile visibility directly
              while signed in. To request full account deletion, correction, or access to your personal data,
              email <ContactEmailLink /> from your registered email address.
            </p>
            <p>
              <strong>Target processing time:</strong> We aim to process account-deletion requests within{' '}
              <strong>14 days</strong>. <em>Note:</em> Self-service one-click account deletion inside the app is
              not yet implemented; requests are currently handled manually via <ContactEmailLink />.
            </p>
          </div>

          <div id="p-8">
            <h2>8. Updates &amp; contact</h2>
            <p>
              We may update this Privacy Policy as the community evolves and will update the effective date above.
              For privacy questions, corrections, grievance inquiries, or deletion requests, email{' '}
              <ContactEmailLink /> or visit the{' '}
              <Link to="/collaborate#contacts" className="text-link">Collaborate page</Link>.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function TermsPage() {
  return (
    <section className="page-shell wrap">
      <PageHeader
        eyebrow={`Terms of service · Effective ${EFFECTIVE_DATE}`}
        title="Terms of Service"
        description={`Operated by ${OPERATOR_NAME} (India). Review notice: Written to reflect the current community platform accurately and pending final human/legal review before wide public launch.`}
        variant="reading"
        actions={<ContactEmailLink />}
      />

      <div className="reading-layout">
        <nav className="reading-toc" aria-label="On this page">
          <span className="eyebrow" style={{ marginBottom: 6 }}>Sections</span>
          <a href="#t-1">1. Eligibility &amp; age</a>
          <a href="#t-2">2. Accounts &amp; use</a>
          <a href="#t-3">3. Content &amp; license</a>
          <a href="#t-4">4. Verification</a>
          <a href="#t-5">5. External links</a>
          <a href="#t-6">6. Account deletion</a>
          <a href="#t-7">7. Availability</a>
          <a href="#t-8">8. Governing law</a>
        </nav>

        <div className="reading-prose">
          <div id="t-1">
            <h2>1. Eligibility &amp; minimum age</h2>
            <p>
              You must be at least <strong>15 years old</strong> to use The Next Wave. If you are aged{' '}
              <strong>15–17</strong>, you must have consent from a parent or lawful guardian before creating an
              account or sharing personal information, in line with applicable Indian DPDP requirements (note that
              automated age-gating and verifiable parental-consent workflows are not yet implemented in the app).
            </p>
          </div>

          <div id="t-2">
            <h2>2. Accounts &amp; acceptable use</h2>
            <ul>
              <li>Provide accurate account details and keep your password and sign-in links secure.</li>
              <li>Follow our <Link to="/guidelines" className="text-link">Community Guidelines</Link> in discussions, projects, events, and mentorship interactions.</li>
              <li>Do not spam, harass, impersonate others, upload malicious or harmful links, or attempt to bypass access controls or privacy protections.</li>
              <li>Do not upload private identity documents to public avatar, project, or achievement buckets; use <strong>/app/verification</strong> only for verification requests.</li>
            </ul>
          </div>

          <div id="t-3">
            <h2>3. Your content &amp; license to display</h2>
            <p>
              You retain ownership of the projects, descriptions, discussions, and files you submit. By publishing
              content on The Next Wave, you grant <strong>{OPERATOR_NAME}</strong> a non-exclusive license to host,
              store, and display that content within the platform according to your chosen visibility setting.
            </p>
            <p>
              Credit every teammate accurately when listing group projects. Do not submit copyrighted material or
              another person’s work without permission.
            </p>
          </div>

          <div id="t-4">
            <h2>4. Verification &amp; moderation</h2>
            <p>
              Verification badges, organization verification, and moderator/admin privileges are granted solely at
              the discretion of authorized community reviewers. Self-published profiles and projects are distinct
              from verified badges. We may restrict, hide, or remove content or accounts that violate these Terms
              or community safety rules.
            </p>
          </div>

          <div id="t-5">
            <h2>5. External links &amp; third-party opportunities</h2>
            <p>
              Events, learning resources, and curated opportunities link to third-party websites (such as external
              hackathon portals, open-source programs, and documentation sites). We do not control or endorse
              third-party websites, terms, or privacy practices.
            </p>
          </div>

          <div id="t-6">
            <h2>6. Account deletion</h2>
            <p>
              You may request account deletion at any time by emailing <ContactEmailLink /> (target processing time:
              within <strong>14 days</strong>), as described in our{' '}
              <Link to="/privacy" className="text-link">Privacy Policy</Link>.
            </p>
          </div>

          <div id="t-7">
            <h2>7. Service availability &amp; disclaimer</h2>
            <p>
              The Next Wave is an independent community-run platform provided on an “as is” and “as available”
              basis without guarantees of uninterrupted uptime, accuracy, or fitness for a particular purpose. To
              the extent permitted by applicable law, the community operators are not liable for indirect losses
              arising from use of the platform or external links.
            </p>
          </div>

          <div id="t-8">
            <h2>8. Governing law &amp; updates</h2>
            <p>
              These Terms are governed by the laws of <strong>India</strong>. We may update these Terms as the
              platform evolves and will revise the effective date at the top of this page. For questions, contact{' '}
              <ContactEmailLink />.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

import { Link } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import { COMMUNITY, getActiveCommunityChannels } from '../../data'

export default function Footer() {
  const channels = getActiveCommunityChannels()
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-about">
            <Link to="/" aria-label="The Next Wave home">
              <BrandLogo variant="compact" showSubtitle />
            </Link>
            <p>{COMMUNITY.intro}</p>
            <span className="footer-tagline">{COMMUNITY.rallyCry}</span>
          </div>

          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              <li><Link to="/community">Community feed</Link></li>
              <li><Link to="/members">Members directory</Link></li>
              <li><Link to="/projects">Projects &amp; teams</Link></li>
              <li><Link to="/events">Events &amp; hackathons</Link></li>
              <li><Link to="/learn">Learning hub</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Ecosystem</h4>
            <ul>
              <li><Link to="/achievements">Achievements</Link></li>
              <li><Link to="/mentorship">Mentorship</Link></li>
              <li><Link to="/opportunities">Opportunities</Link></li>
              <li><Link to="/organizations">Organizations</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Community</h4>
            <ul>
              <li><Link to="/about">About us</Link></li>
              <li><Link to="/about#structure">Community structure</Link></li>
              <li><Link to="/collaborate">Open to collaboration</Link></li>
              <li><Link to="/profile/edit">Share your work</Link></li>
              <li><Link to="/signup">Join The Next Wave</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Trust &amp; Legal</h4>
            <ul>
              <li><Link to="/guidelines">Working rules &amp; guidelines</Link></li>
              <li><Link to="/privacy">Privacy policy</Link></li>
              <li><Link to="/terms">Terms of service</Link></li>
              <li><Link to="/collaborate#contacts">Contact leads</Link></li>
              {channels.map((ch) => (
                <li key={ch.label}>
                  <a
                    href={ch.href}
                    target={ch.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel={ch.href.startsWith('mailto:') ? undefined : 'noreferrer'}
                  >
                    {ch.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {COMMUNITY.name}. {COMMUNITY.tagline}</span>
          <span>Built by the community, for curious builders.</span>
        </div>
      </div>
    </footer>
  )
}

import { ArrowUp, Instagram, Leaf, Mail, Phone } from 'lucide-react';
import { SITE_CONFIG } from '../data/portfolioData';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
              <Leaf size={20} />
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem' }}>
                {SITE_CONFIG.shortName}
              </strong>
            </div>
            <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{SITE_CONFIG.roleLabel}</p>
            <p style={{ margin: 0, opacity: 0.85, fontSize: '0.92rem' }}>
              &ldquo;{SITE_CONFIG.footerTagline}&rdquo;
            </p>
          </div>

          <div>
            <strong style={{ display: 'block', marginBottom: '12px' }}>Navigation</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.92rem' }}>
              <a href="#home">Home</a>
              <a href="#about">About</a>
              <a href="#projects">Projects</a>
              <a href="#certifications">Certifications</a>
              <a href="#contact">Contact</a>
            </div>
          </div>

          <div>
            <strong style={{ display: 'block', marginBottom: '12px' }}>Direct Contact</strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.92rem' }}>
              <a
                href={SITE_CONFIG.contact.emailHref}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <Mail size={15} />
                {SITE_CONFIG.contact.email}
              </a>
              <a
                href={SITE_CONFIG.contact.phoneHref}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <Phone size={15} />
                {SITE_CONFIG.contact.phoneDisplay}
              </a>
              <a
                href={SITE_CONFIG.contact.instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <Instagram size={15} />
                Instagram
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {currentYear} {SITE_CONFIG.contact.fullName}. All rights reserved.
          </span>
          <button type="button" className="back-to-top" onClick={scrollToTop}>
            <ArrowUp size={15} aria-hidden="true" />
            Back to Top
          </button>
        </div>
      </div>
    </footer>
  );
}

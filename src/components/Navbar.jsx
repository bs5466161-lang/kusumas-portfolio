import { useState } from 'react';
import { Leaf, Lock, Menu, X } from 'lucide-react';
import { NAV_LINKS, SITE_CONFIG } from '../data/portfolioData';

export default function Navbar({ activeSection, onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <a href="#home" className="brand" aria-label={SITE_CONFIG.brandName}>
          <span className="brand-mark" aria-hidden="true">
            <Leaf size={20} />
          </span>
          <span className="brand-text">
            <span className="brand-name">Nutritionful</span>
            <span className="brand-sub">{SITE_CONFIG.shortName}</span>
          </span>
        </a>

        <nav className="nav-links" aria-label="Primary Navigation">
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`nav-link ${activeSection === link.id ? 'active' : ''}`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-secondary nav-cta-desktop"
            onClick={() => onNavigate && onNavigate('/registration')}
          >
            Registration
          </button>
          <a href="#contact" className="btn btn-primary nav-cta-desktop">
            Let&apos;s Connect
          </a>
          <button
            type="button"
            aria-label="Lock"
            onClick={() => onNavigate && onNavigate('/secure-admin')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--muted)',
              padding: '6px',
              opacity: 0.45,
            }}
          >
            <Lock size={15} />
          </button>
          <button
            type="button"
            className="hamburger-btn"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-menu" aria-label="Mobile Navigation">
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`nav-link ${activeSection === link.id ? 'active' : ''}`}
              onClick={handleNavClick}
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: '8px' }}
            onClick={() => {
              handleNavClick();
              if (onNavigate) onNavigate('/registration');
            }}
          >
            Registration
          </button>
          <a
            href="#contact"
            className="btn btn-primary"
            style={{ marginTop: '8px' }}
            onClick={handleNavClick}
          >
            Let&apos;s Connect
          </a>
        </nav>
      )}
    </header>
  );
}

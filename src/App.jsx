import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Education from './components/Education';
import Expertise from './components/Expertise';
import Projects from './components/Projects';
import Certifications from './components/Certifications';
import ResearchWorkshops from './components/ResearchWorkshops';
import PatientNutrition from './components/PatientNutrition';
import BmiCalculator from './components/BmiCalculator';
import Skills from './components/Skills';
import Contact from './components/Contact';
import Footer from './components/Footer';
import PublicPaymentPortal from './pages/PublicPaymentPortal';
import AdminPortal from './pages/AdminPortal';
import RegistrationPage from './pages/RegistrationPage';
import {
  CAREER_OBJECTIVE,
  CERTIFICATIONS,
  EDUCATION_TIMELINE,
  NAV_LINKS,
  SITE_CONFIG,
  SKILLS_DATA,
} from './data/portfolioData';

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname || '/');
  const [activeSection, setActiveSection] = useState('home');
  const [resumeOpen, setResumeOpen] = useState(false);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (route !== '/') return;
    const sectionIds = NAV_LINKS.map((l) => l.id);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [route]);

  if (route === '/payment') {
    return <PublicPaymentPortal onNavigate={navigate} />;
  }

  if (route === '/registration') {
    return <RegistrationPage onNavigate={navigate} />;
  }

  if (route === '/secure-admin') {
    return <AdminPortal onNavigate={navigate} />;
  }

  return (
    <>
      <Navbar activeSection={activeSection} onNavigate={navigate} />
      <main>
        <Hero onOpenResume={() => setResumeOpen(true)} />
        <About />
        <Expertise />
        <Projects />
        <Certifications />
        <ResearchWorkshops />
        <PatientNutrition />
        <BmiCalculator />
        <Skills />
        <Contact />
      </main>
      <Footer />

      {resumeOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resume-modal-title"
          onClick={() => setResumeOpen(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              aria-label="Close resume summary"
              onClick={() => setResumeOpen(false)}
            >
              <X size={18} />
            </button>

            <span className="section-eyebrow">Academic Resume Summary</span>
            <h3
              id="resume-modal-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.9rem',
                color: 'var(--forest)',
                margin: '4px 0 4px',
              }}
            >
              {SITE_CONFIG.contact.fullName}
            </h3>
            <p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: '0.92rem' }}>
              {SITE_CONFIG.roleLabel} &bull; {SITE_CONFIG.contact.location} &bull;{' '}
              {SITE_CONFIG.contact.phoneDisplay}
            </p>

            <h4 style={{ margin: '0 0 6px', color: 'var(--forest)' }}>Career Objective</h4>
            <p style={{ margin: '0 0 16px', fontSize: '0.92rem', color: 'var(--charcoal)' }}>
              {CAREER_OBJECTIVE}
            </p>

            <h4 style={{ margin: '0 0 6px', color: 'var(--forest)' }}>Education</h4>
            <ul style={{ paddingLeft: '18px', margin: '0 0 16px', fontSize: '0.92rem' }}>
              {EDUCATION_TIMELINE.map((edu) => (
                <li key={edu.degree} style={{ marginBottom: '4px' }}>
                  <strong>{edu.degree}</strong> ({edu.period}) — {edu.institution}
                </li>
              ))}
            </ul>

            <h4 style={{ margin: '0 0 6px', color: 'var(--forest)' }}>Certifications</h4>
            <ul style={{ paddingLeft: '18px', margin: '0 0 16px', fontSize: '0.92rem' }}>
              {CERTIFICATIONS.map((c) => (
                <li key={c.title} style={{ marginBottom: '4px' }}>
                  {c.title} — {c.issuer} ({c.date})
                </li>
              ))}
            </ul>

            <h4 style={{ margin: '0 0 6px', color: 'var(--forest)' }}>Skills &amp; Languages</h4>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--charcoal)' }}>
              <strong>Technical:</strong> {SKILLS_DATA.technical.join(', ')}
              <br />
              <strong>Professional:</strong> {SKILLS_DATA.professional.join(', ')}
              <br />
              <strong>Languages:</strong> {SKILLS_DATA.languages.join(', ')}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

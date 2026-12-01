import { Award, Calendar, Building2 } from 'lucide-react';
import { CERTIFICATIONS } from '../data/portfolioData';

export default function Certifications() {
  return (
    <section id="certifications" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Award size={15} aria-hidden="true" />
            Verified Learning
          </span>
          <h2 className="section-title">Certifications</h2>
          <p className="section-subtitle">
            Specialized master classes and verified academic certificates in clinical nutrition,
            microbiome science, and food processing.
          </p>
        </div>

        <div className="grid-3">
          {CERTIFICATIONS.map((cert) => (
            <article key={cert.title} className="card">
              <div className="icon-box" aria-hidden="true">
                <Award size={22} />
              </div>
              <h3 style={{ margin: '0 0 10px', fontSize: '1.08rem', color: 'var(--forest)' }}>
                {cert.title}
              </h3>
              <p
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  margin: '0 0 8px',
                  fontSize: '0.9rem',
                  color: 'var(--muted)',
                }}
              >
                <Building2 size={16} style={{ flexShrink: 0, marginTop: '3px' }} />
                <span>{cert.issuer}</span>
              </p>
              <p
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  margin: 0,
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: 'var(--sage)',
                }}
              >
                <Calendar size={15} />
                <span>{cert.date}</span>
              </p>
              {cert.note && (
                <div style={{ marginTop: '12px' }}>
                  <span className="tag" style={{ backgroundColor: 'var(--peach-soft)' }}>
                    {cert.note}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

import { GraduationCap } from 'lucide-react';
import { EDUCATION_TIMELINE } from '../data/portfolioData';

export default function Education() {
  return (
    <section id="education" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <GraduationCap size={16} aria-hidden="true" />
            Academic Background
          </span>
          <h2 className="section-title">Education</h2>
          <p className="section-subtitle">
            Building a strong foundation in food science, biological sciences, and clinical
            nutrition principles.
          </p>
        </div>

        <div className="timeline">
          {EDUCATION_TIMELINE.map((edu) => (
            <article key={edu.degree} className="card timeline-item">
              <span className="timeline-dot" aria-hidden="true" />
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '8px',
                  marginBottom: '6px',
                }}
              >
                <h3 style={{ margin: 0, color: 'var(--forest)', fontSize: '1.2rem' }}>
                  {edu.degree}
                </h3>
                <span className="tag" style={{ margin: 0 }}>
                  {edu.period}
                </span>
              </div>
              <p style={{ margin: 0, color: 'var(--muted)' }}>{edu.institution}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

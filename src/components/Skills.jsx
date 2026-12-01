import { Globe, Laptop, Sparkles } from 'lucide-react';
import { SKILLS_DATA } from '../data/portfolioData';

export default function Skills() {
  return (
    <section id="skills" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Sparkles size={15} aria-hidden="true" />
            Core Competencies
          </span>
          <h2 className="section-title">Technical, Professional &amp; Language Skills</h2>
        </div>

        <div className="grid-3">
          <article className="card">
            <div className="icon-box" aria-hidden="true">
              <Laptop size={22} />
            </div>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>Technical Skills</h3>
            <div className="tag-list" style={{ margin: 0 }}>
              {SKILLS_DATA.technical.map((skill) => (
                <span key={skill} className="tag">
                  {skill}
                </span>
              ))}
            </div>
          </article>

          <article className="card">
            <div className="icon-box" aria-hidden="true">
              <Sparkles size={22} />
            </div>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>Professional Skills</h3>
            <div className="tag-list" style={{ margin: 0 }}>
              {SKILLS_DATA.professional.map((skill) => (
                <span key={skill} className="tag">
                  {skill}
                </span>
              ))}
            </div>
          </article>

          <article className="card">
            <div className="icon-box" aria-hidden="true">
              <Globe size={22} />
            </div>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>Languages</h3>
            <div className="tag-list" style={{ margin: 0 }}>
              {SKILLS_DATA.languages.map((lang) => (
                <span key={lang} className="tag">
                  {lang}
                </span>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

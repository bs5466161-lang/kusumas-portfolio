import { BookOpen, CalendarDays, Compass, Users } from 'lucide-react';
import {
  CAREER_OBJECTIVE,
  LEADERSHIP_ACTIVITIES,
  RESEARCH_INTERESTS,
  WORKSHOPS,
} from '../data/portfolioData';

export default function ResearchWorkshops() {
  return (
    <section id="research" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <BookOpen size={15} aria-hidden="true" />
            Academic Inquiry &amp; Engagement
          </span>
          <h2 className="section-title">Research, Workshops &amp; Leadership</h2>
          <p className="section-subtitle">
            Committed to evidence-based nutrition research, continuous scientific learning, and
            active student leadership.
          </p>
        </div>

        <div className="grid-2" style={{ marginBottom: '28px' }}>
          <article className="card">
            <div className="icon-box" aria-hidden="true">
              <Compass size={22} />
            </div>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
              Research &amp; Academic Interests
            </h3>
            <ul style={{ paddingLeft: '18px', margin: '0 0 18px', color: 'var(--charcoal)' }}>
              {RESEARCH_INTERESTS.map((interest) => (
                <li key={interest} style={{ marginBottom: '8px' }}>
                  {interest}
                </li>
              ))}
            </ul>
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                backgroundColor: 'var(--cream)',
                border: '1px solid var(--border)',
              }}
            >
              <strong style={{ display: 'block', color: 'var(--forest)', marginBottom: '6px' }}>
                Career Objective
              </strong>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--muted)' }}>
                {CAREER_OBJECTIVE}
              </p>
            </div>
          </article>

          <article className="card">
            <div className="icon-box" aria-hidden="true">
              <Users size={22} />
            </div>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
              Leadership &amp; Activities
            </h3>
            <div className="highlights-grid" style={{ marginTop: 0 }}>
              {LEADERSHIP_ACTIVITIES.map((activity) => (
                <div key={activity} className="highlight-pill">
                  <span>{activity}</span>
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '18px',
            }}
          >
            <CalendarDays size={20} style={{ color: 'var(--forest)' }} />
            <h3 style={{ margin: 0, color: 'var(--forest)' }}>
              Workshops &amp; Academic Participation
            </h3>
          </div>

          <div className="grid-2">
            {WORKSHOPS.map((item) => (
              <div
                key={item.title}
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--cream)',
                  border: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '10px',
                    alignItems: 'flex-start',
                    marginBottom: '6px',
                  }}
                >
                  <strong style={{ color: 'var(--forest)', fontSize: '0.95rem' }}>
                    {item.title}
                  </strong>
                  <span className="tag" style={{ margin: 0, flexShrink: 0 }}>
                    {item.year}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
                  {item.venue}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

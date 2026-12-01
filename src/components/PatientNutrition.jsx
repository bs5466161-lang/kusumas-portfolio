import { useState } from 'react';
import { ArrowRight, Heart, Info, Salad } from 'lucide-react';
import { PATIENT_TOPICS } from '../data/portfolioData';

export default function PatientNutrition() {
  const [selectedTopic, setSelectedTopic] = useState(PATIENT_TOPICS[0]);

  return (
    <section id="wellness-education" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Heart size={15} aria-hidden="true" />
            Community &amp; Wellness Education
          </span>
          <h2 className="section-title">Small Nutrition Choices. Healthier Tomorrows.</h2>
          <p className="section-subtitle">
            Accessible nutrition awareness topics designed to support everyday healthy eating and
            informed lifestyle choices.
          </p>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="grid-2" style={{ gap: '14px' }}>
            {PATIENT_TOPICS.map((topic) => {
              const isSelected = selectedTopic.title === topic.title;
              return (
                <button
                  key={topic.title}
                  type="button"
                  onClick={() => setSelectedTopic(topic)}
                  className="card"
                  style={{
                    textAlign: 'left',
                    padding: '18px',
                    borderColor: isSelected ? 'var(--forest)' : 'var(--border)',
                    backgroundColor: isSelected ? 'var(--sage-light)' : 'var(--white)',
                  }}
                >
                  <strong style={{ display: 'block', color: 'var(--forest)', fontSize: '0.96rem' }}>
                    {topic.title}
                  </strong>
                </button>
              );
            })}
          </div>

          <div className="card" style={{ backgroundColor: 'var(--cream)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div className="icon-box" style={{ marginBottom: 0 }}>
                <Salad size={22} />
              </div>
              <h3 style={{ margin: 0, color: 'var(--forest)', fontSize: '1.25rem' }}>
                {selectedTopic.title}
              </h3>
            </div>

            <p style={{ color: 'var(--charcoal)', marginBottom: '20px' }}>
              {selectedTopic.summary}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
              <a href="#bmi-calculator" className="btn btn-secondary">
                Explore Nutrition Topics
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <a href="#contact" className="btn btn-primary">
                Contact Kusuma Priya
              </a>
            </div>

            <div className="disclaimer-box" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Educational Note:</strong> This section provides general nutrition
                education and awareness only. It is not a substitute for medical advice, diagnosis,
                or personalized clinical treatment.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

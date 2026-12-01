import {
  ClipboardList,
  FileText,
  HeartPulse,
  MessageCircleHeart,
  Ruler,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { EXPERTISE_ITEMS } from '../data/portfolioData';

const ICON_MAP = {
  ClipboardList,
  Ruler,
  HeartPulse,
  MessageCircleHeart,
  ShieldCheck,
  FileText,
};

export default function Expertise() {
  return (
    <section id="expertise" className="section section-alt">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Stethoscope size={15} aria-hidden="true" />
            Core Capabilities
          </span>
          <h2 className="section-title">Clinical &amp; Nutrition Expertise</h2>
          <p className="section-subtitle">
            Academic and practical competencies developed through coursework, case studies, and
            community nutrition initiatives.
          </p>
        </div>

        <div className="grid-3">
          {EXPERTISE_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon] || ClipboardList;
            return (
              <article key={item.id} className="card">
                <div className="icon-box" aria-hidden="true">
                  <Icon size={22} />
                </div>
                <h3 style={{ margin: '0 0 10px', fontSize: '1.12rem', color: 'var(--forest)' }}>
                  {item.title}
                </h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.94rem' }}>
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

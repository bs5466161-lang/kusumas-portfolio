import { CheckCircle2, Sprout } from 'lucide-react';
import { ABOUT_HIGHLIGHTS, SITE_CONFIG } from '../data/portfolioData';

export default function About() {
  return (
    <section id="about" className="section section-alt">
      <div className="container about-grid">
        <div className="about-photo-frame">
          <div className="about-photo-inner">
            <img
              src={SITE_CONFIG.portraits.about}
              alt="Kusuma Priya reviewing nutrition notes at her desk"
              loading="lazy"
            />
          </div>
        </div>

        <div>
          <span className="section-eyebrow">
            <Sprout size={15} aria-hidden="true" />
            About Me
          </span>
          <h2 className="section-title">
            Passionate About Nutrition. Dedicated to Better Health.
          </h2>

          <div className="about-paragraphs">
            <p>
              I&apos;m Inukonda Kusuma Priya, currently pursuing my Bachelor of Science in Food
              Science &amp; Nutrition at Ch. S. D. St. Theresa&apos;s College for Women, Andhra
              Pradesh.
            </p>
            <p>
              I am passionate about clinical nutrition, public health, dietary assessment and
              evidence-based nutrition education.
            </p>
            <p>
              My academic journey has helped me develop an understanding of nutritional assessment,
              therapeutic nutrition, food safety, research methodology and community health
              awareness.
            </p>
            <p>
              My goal is to contribute to nutrition research and healthcare initiatives that improve
              health outcomes at individual and community levels.
            </p>
          </div>

          <div className="highlights-grid">
            {ABOUT_HIGHLIGHTS.map((item) => (
              <div key={item} className="highlight-pill">
                <CheckCircle2 size={18} style={{ color: 'var(--sage)', flexShrink: 0 }} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

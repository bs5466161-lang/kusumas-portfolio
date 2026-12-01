import { ArrowRight, Apple, FileText, Leaf, Mail, Sparkles } from 'lucide-react';
import { SITE_CONFIG } from '../data/portfolioData';

export default function Hero({ onOpenResume }) {
  return (
    <section id="home" className="hero">
      <div className="container hero-grid">
        <div>
          <span className="hero-badge">
            <Sparkles size={14} aria-hidden="true" />
            ASPIRING CLINICAL NUTRITIONIST
          </span>
          <h1 className="hero-title">Healthy Living Begins With Better Nutrition.</h1>
          <p className="hero-desc">
            I&apos;m Kusuma Priya, a Food Science &amp; Nutrition student passionate about
            evidence-based nutrition, public health and improving healthy lifestyle awareness.
          </p>

          <div className="hero-cta-group">
            <a href="#about" className="btn btn-primary">
              Explore My Journey
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <button type="button" className="btn btn-secondary" onClick={onOpenResume}>
              <FileText size={17} aria-hidden="true" />
              View My Resume
            </button>
            <a href="#contact" className="btn btn-outline">
              <Mail size={17} aria-hidden="true" />
              Get In Touch
            </a>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-frame">
            <div className="hero-img-wrap">
              <img
                src={SITE_CONFIG.portraits.hero}
                alt="Inukonda Kusuma Priya, B.Sc. Food Science and Nutrition student"
                loading="eager"
              />
            </div>
            <div className="hero-caption">
              Food Science &amp; Nutrition | Public Health Interest
            </div>

            <div className="floating-pill floating-pill-top" aria-hidden="true">
              <Leaf size={16} />
              <span>Evidence-Based</span>
            </div>
            <div className="floating-pill floating-pill-bottom" aria-hidden="true">
              <Apple size={16} />
              <span>Wellness &amp; Care</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

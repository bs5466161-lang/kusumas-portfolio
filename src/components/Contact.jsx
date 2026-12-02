import { useState } from 'react';
import { Instagram, Mail, MapPin, MessageSquare, Phone, Send } from 'lucide-react';
import { SITE_CONFIG } from '../data/portfolioData';

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const { name, email, subject, message } = formData;

    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete all fields before submitting.');
      setNotice('');
      return;
    }

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    if (!emailValid) {
      setError('Please enter a valid email address.');
      setNotice('');
      return;
    }

    setError('');
    const mailtoSubject = encodeURIComponent(subject.trim());
    const mailtoBody = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`
    );
    window.location.href = `${SITE_CONFIG.contact.emailHref}?subject=${mailtoSubject}&body=${mailtoBody}`;
    setNotice(
      'Your default email client has been opened with your message. (Note: This static frontend has no backend server.)'
    );
  };

  return (
    <section id="contact" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Mail size={15} aria-hidden="true" />
            Get In Touch
          </span>
          <h2 className="section-title">Let&apos;s Connect &amp; Grow Together.</h2>
          <p className="section-subtitle">
            Open to learning opportunities, nutrition research, academic collaborations and
            professional opportunities in nutrition and public health.
          </p>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <h3 style={{ margin: '0 0 18px', color: 'var(--forest)' }}>Contact Information</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <MapPin size={18} style={{ color: 'var(--sage)' }} />
                <span>
                  <strong>{SITE_CONFIG.contact.fullName}</strong> — {SITE_CONFIG.contact.location}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Phone size={18} style={{ color: 'var(--sage)' }} />
                <a href={SITE_CONFIG.contact.phoneHref}>{SITE_CONFIG.contact.phoneDisplay}</a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Mail size={18} style={{ color: 'var(--sage)' }} />
                <a href={SITE_CONFIG.contact.emailHref}>{SITE_CONFIG.contact.email}</a>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <a href={SITE_CONFIG.contact.phoneHref} className="btn btn-primary">
                <Phone size={16} aria-hidden="true" />
                Call Now
              </a>
              <a href={SITE_CONFIG.contact.emailHref} className="btn btn-secondary">
                <Mail size={16} aria-hidden="true" />
                Send Email
              </a>
              <a
                href={SITE_CONFIG.contact.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                <MessageSquare size={16} aria-hidden="true" />
                WhatsApp
              </a>
              <a
                href={SITE_CONFIG.contact.instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                <Instagram size={16} aria-hidden="true" />
                Instagram
              </a>
            </div>
          </div>

          <form className="card" onSubmit={handleSubmit} noValidate>
            <h3 style={{ margin: '0 0 16px', color: 'var(--forest)' }}>Send a Message</h3>

            <div className="form-group">
              <label htmlFor="contact-name" className="form-label">
                Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                className="form-input"
                placeholder="Your full name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-email" className="form-label">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-subject" className="form-label">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                className="form-input"
                placeholder="Research inquiry, collaboration, or opportunity"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="contact-message" className="form-label">
                Message
              </label>
              <textarea
                id="contact-message"
                rows="4"
                className="form-textarea"
                placeholder="Write your message here..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p
                style={{
                  color: 'var(--forest)',
                  backgroundColor: 'var(--sage-light)',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
                role="status"
              >
                {notice}
              </p>
            )}

            <button type="submit" className="btn btn-primary" style={{ marginTop: '6px' }}>
              <Send size={16} aria-hidden="true" />
              Open Email to Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

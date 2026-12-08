import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';

export default function PublicPaymentPortal({ onNavigate }) {
  const [activeQr, setActiveQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanSessionId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('session') || '';
  });

  const [form, setForm] = useState({
    customer_name: '',
    mobile_number: '',
    email: '',
    amount: '',
    utr_number: '',
  });
  const [screenshot, setScreenshot] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [regForm, setRegForm] = useState({ full_name: '', email: '', mobile_number: '' });
  const [regState, setRegState] = useState({ status: 'idle', message: '' });

  const fetchActiveQr = useCallback(async () => {
    try {
      const res = await fetch('/api/payments/public');
      if (res.ok) {
        const data = await res.json();
        setActiveQr(data.activeQr || null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveQr();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = () => fetchActiveQr();
    return () => ws.close();
  }, [fetchActiveQr]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Please upload a JPG, JPEG, PNG, or WEBP screenshot.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Screenshot size must be under 5 MB.');
      return;
    }
    setError('');
    setScreenshot(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleStudentRegister = async (e) => {
    e.preventDefault();
    setRegState({ status: 'loading', message: '' });
    try {
      const res = await fetch('/api/payments/register-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setRegState({ status: 'success', message: data.message });
      setForm((prev) => ({
        ...prev,
        customer_name: prev.customer_name || regForm.full_name,
        email: prev.email || regForm.email,
        mobile_number: prev.mobile_number || regForm.mobile_number,
      }));
    } catch (err) {
      setRegState({ status: 'error', message: err.message });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeQr) return;
    setError('');

    if (!form.customer_name.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!/^\+?[0-9]{10,15}$/.test(form.mobile_number.trim())) {
      setError('Please enter a valid 10–15 digit mobile number.');
      return;
    }
    if (Number(form.amount) <= 0 || Number.isNaN(Number(form.amount))) {
      setError('Please enter a valid positive payment amount.');
      return;
    }
    if (!/^[A-Za-z0-9]{6,40}$/.test(form.utr_number.trim())) {
      setError('UTR / Reference number must be 6–40 alphanumeric characters.');
      return;
    }
    if (!screenshot) {
      setError('Please upload your payment screenshot.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('qr_id', activeQr.id);
      fd.append('customer_name', form.customer_name.trim());
      fd.append('mobile_number', form.mobile_number.trim());
      fd.append('email', form.email.trim());
      fd.append('amount', form.amount);
      fd.append('utr_number', form.utr_number.trim());
      fd.append('scan_session_id', scanSessionId);
      fd.append('screenshot', screenshot);

      const res = await fetch('/api/payments/submit', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');

      setSubmittedMessage(data.message);
      setForm({ customer_name: '', mobile_number: '', email: '', amount: '', utr_number: '' });
      setScreenshot(null);
      setPreviewUrl('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--cream)', paddingBottom: '64px' }}>
      <header className="navbar">
        <div className="container navbar-inner">
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '8px 14px', fontSize: '0.86rem' }}
            onClick={() => onNavigate('/')}
          >
            <ArrowLeft size={16} />
            Back to Portfolio
          </button>

          <button
            type="button"
            aria-label="Lock"
            onClick={() => onNavigate('/secure-admin')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--muted)',
              padding: '6px',
              opacity: 0.45,
            }}
          >
            <Lock size={15} />
          </button>
        </div>
      </header>

      <main className="container" style={{ paddingTop: '40px', maxWidth: '860px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <span className="section-eyebrow">
            <ShieldCheck size={15} />
            Secure Payment Portal
          </span>
          <h1 className="section-title" style={{ marginBottom: '10px' }}>
            Scan and Pay Securely
          </h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Scan the active QR code below using any UPI app, then submit your payment details and
            screenshot for verification.
          </p>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center' }}>
            Loading payment details...
          </div>
        ) : !activeQr ? (
          <div className="card" style={{ textAlign: 'center' }}>
            <h3 style={{ color: 'var(--forest)', margin: '0 0 8px' }}>
              Payment Temporarily Unavailable
            </h3>
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              No active payment QR is currently available. Please check back shortly.
            </p>
          </div>
        ) : submittedMessage ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 26px' }}>
            <CheckCircle2 size={46} style={{ color: 'var(--forest)', margin: '0 auto 14px' }} />
            <h2 style={{ color: 'var(--forest)', margin: '0 0 10px' }}>Submission Received</h2>
            <p style={{ color: 'var(--charcoal)', maxWidth: '520px', margin: '0 auto 24px' }}>
              {submittedMessage}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setSubmittedMessage('')}
            >
              Submit Another Payment
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Student Registration & Email Verification */}
            <form className="card" onSubmit={handleStudentRegister} noValidate>
              <h3 style={{ margin: '0 0 8px', color: 'var(--forest)' }}>
                Student Registration &amp; Email Verification
              </h3>
              <p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: '0.9rem' }}>
                Enter your email to register and receive a verification link before completing your
                payment. (Limited to 3 requests per 15 minutes.)
              </p>
              <div className="grid-3" style={{ gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={regForm.full_name}
                    onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={regForm.mobile_number}
                    onChange={(e) => setRegForm({ ...regForm, mobile_number: e.target.value })}
                  />
                </div>
              </div>
              {regState.status === 'error' && (
                <p className="form-error" role="alert">
                  {regState.message}
                </p>
              )}
              {regState.status === 'success' && (
                <p
                  role="status"
                  style={{
                    backgroundColor: 'var(--sage-light)',
                    color: 'var(--forest)',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {regState.message}
                </p>
              )}
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={regState.status === 'loading'}
              >
                {regState.status === 'loading' ? 'Sending...' : 'Register & Verify Email'}
              </button>
            </form>

            {/* Active QR Card */}
            <div className="card" style={{ textAlign: 'center' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--sage-light)',
                  color: 'var(--forest)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  marginBottom: '12px',
                }}
              >
                <QrCode size={14} />
                {activeQr.qr_name}
              </div>

              <div
                style={{
                  maxWidth: '290px',
                  margin: '0 auto 14px',
                  padding: '14px',
                  borderRadius: '18px',
                  backgroundColor: 'var(--cream)',
                  border: '1px solid var(--border)',
                }}
              >
                <img
                  src={activeQr.cropped_image_url}
                  alt={activeQr.qr_name}
                  style={{ width: '100%', borderRadius: '10px', objectFit: 'contain' }}
                />
              </div>

              {activeQr.tracking_url && (
                <a
                  href={activeQr.tracking_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.86rem' }}
                >
                  Open Payment Link
                </a>
              )}
            </div>

            {/* User Details & Screenshot Form */}
            <form className="card" onSubmit={handleSubmit} noValidate>
              <h3 style={{ margin: '0 0 16px', color: 'var(--forest)' }}>Payment Details</h3>

              <div className="grid-2" style={{ gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number *</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="10-digit mobile number"
                    value={form.mobile_number}
                    onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address (Optional)</label>
                  <input
                    type="email"
                    className="form-input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Amount (INR) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className="form-input"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Transaction Reference / UTR Number *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.utr_number}
                    onChange={(e) => setForm({ ...form, utr_number: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">QR Code ID</label>
                  <input type="text" className="form-input" value={activeQr.id} readOnly />
                </div>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '20px 0' }} />

              <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
                Upload Payment Screenshot
              </h3>
              <div className="form-group">
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                />
              </div>

              {previewUrl && (
                <div style={{ marginBottom: '16px' }}>
                  <img
                    src={previewUrl}
                    alt="Payment screenshot preview"
                    style={{
                      maxHeight: '220px',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      marginBottom: '8px',
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                    onClick={() => {
                      setScreenshot(null);
                      setPreviewUrl('');
                    }}
                  >
                    <Trash2 size={14} /> Remove Screenshot
                  </button>
                </div>
              )}

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Upload size={16} />
                {submitting ? 'Submitting...' : 'Submit Payment'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

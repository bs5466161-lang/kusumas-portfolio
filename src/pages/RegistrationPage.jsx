import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, MailCheck, ShieldCheck } from 'lucide-react';

export default function RegistrationPage({ onNavigate }) {
  const [workshops, setWorkshops] = useState([]);
  const [slots, setSlots] = useState([]);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    qualification: '',
    college: '',
    workshop_id: '',
    slot_id: '',
    additional_info: '',
  });

  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [otpErr, setOtpErr] = useState('');

  const [regResult, setRegResult] = useState(null);
  const [bookingId, setBookingId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/workshops')
      .then((r) => r.json())
      .then((d) => {
        setWorkshops(d.workshops || []);
        setSlots(d.slots || []);
        if (d.workshops?.[0]) {
          const firstWs = d.workshops[0].id;
          const firstSlot = (d.slots || []).find((s) => s.workshop_id === firstWs);
          setForm((prev) => ({ ...prev, workshop_id: firstWs, slot_id: firstSlot?.id || '' }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setOtpErr('');
    setOtpMsg('');
    const res = await fetch('/api/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOtpErr(data.error || 'Failed to send OTP.');
      return;
    }
    setOtpSent(true);
    setCooldown(60);
    setOtpMsg(data.message);
  };

  const handleVerifyOtp = async () => {
    setOtpErr('');
    const res = await fetch('/api/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email, otp }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOtpErr(data.error || 'OTP verification failed.');
      return;
    }
    setEmailVerificationToken(data.emailVerificationToken);
    setOtpMsg('Email verified successfully!');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, emailVerificationToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setRegResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRazorpayPayment = async () => {
    setError('');
    try {
      const orderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registration_id: regResult.registrationId }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error || 'Could not initiate payment.');

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout script not loaded.');
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'Nutritionful | Kusuma Priya',
        description: 'Workshop Registration Fee (₹50)',
        order_id: orderData.orderId,
        prefill: {
          name: form.full_name,
          email: form.email,
          contact: form.mobile_number,
        },
        handler: async (response) => {
          const verifyRes = await fetch('/api/razorpay/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.verified) {
            setBookingId(verifyData.bookingId);
          } else {
            setError(verifyData.error || 'Payment verification failed.');
          }
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      setError(err.message);
    }
  };

  const availableSlots = slots.filter((s) => s.workshop_id === form.workshop_id);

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
            <ArrowLeft size={16} /> Back to Home
          </button>
          <span style={{ fontWeight: 700, color: 'var(--forest)' }}>Workshop Registration</span>
        </div>
      </header>

      <main className="container" style={{ paddingTop: '36px', maxWidth: '820px' }}>
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <span className="section-eyebrow">
            <ShieldCheck size={15} /> Student Workshop Registration
          </span>
          <h1 className="section-title">Register &amp; Book Your Slot</h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Verify your email with a 6-digit OTP, complete your registration, and proceed to
            payment.
          </p>
        </div>

        {bookingId ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <CheckCircle2 size={48} style={{ color: 'var(--forest)', margin: '0 auto 12px' }} />
            <h2 style={{ color: 'var(--forest)', margin: '0 0 8px' }}>Booking Confirmed!</h2>
            <p style={{ margin: '0 0 6px' }}>
              <strong>Registration ID:</strong> {regResult.registrationId}
            </p>
            <p style={{ margin: '0 0 18px' }}>
              <strong>Booking ID:</strong> {bookingId}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('/')}>
              Return to Portfolio
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <form className="card" onSubmit={handleRegister}>
              <h3 style={{ margin: '0 0 16px', color: 'var(--forest)' }}>Student Details</h3>
              <div className="grid-2" style={{ gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number (10 digits) *</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    placeholder="10-digit mobile number"
                    className="form-input"
                    value={form.mobile_number}
                    onChange={(e) =>
                      setForm({ ...form, mobile_number: e.target.value.replace(/\D/g, '').slice(0, 10) })
                    }
                    required
                  />
                </div>
              </div>

              {/* Email OTP Verification */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--cream)',
                  border: '1px solid var(--border)',
                  marginBottom: '16px',
                }}
              >
                <label className="form-label">Email Address (OTP Verification Required) *</label>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <input
                    type="email"
                    className="form-input"
                    style={{ flex: 1, minWidth: '220px' }}
                    value={form.email}
                    onChange={(e) => {
                      setForm({ ...form, email: e.target.value });
                      setEmailVerificationToken('');
                    }}
                    disabled={!!emailVerificationToken}
                    required
                  />
                  {!emailVerificationToken && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={cooldown > 0 || !form.email}
                      onClick={handleSendOtp}
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  )}
                </div>

                {otpSent && !emailVerificationToken && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      maxLength={6}
                      className="form-input"
                      style={{ maxWidth: '180px' }}
                      placeholder="6-digit OTP"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                    <button type="button" className="btn btn-primary" onClick={handleVerifyOtp}>
                      <MailCheck size={16} /> Verify OTP
                    </button>
                  </div>
                )}

                {otpErr && <p className="form-error">{otpErr}</p>}
                {otpMsg && <p style={{ color: 'var(--forest)', fontWeight: 600, margin: '8px 0 0' }}>{otpMsg}</p>}
              </div>

              <div className="grid-2" style={{ gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Qualification *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., B.Sc. Food Science & Nutrition"
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">College / Institution *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.college}
                    onChange={(e) => setForm({ ...form, college: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Workshop Selection *</label>
                  <select
                    className="form-input"
                    value={form.workshop_id}
                    onChange={(e) => {
                      const wsId = e.target.value;
                      const firstSlot = slots.find((s) => s.workshop_id === wsId);
                      setForm({ ...form, workshop_id: wsId, slot_id: firstSlot?.id || '' });
                    }}
                  >
                    {workshops.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Additional Information</label>
                <textarea
                  rows="2"
                  className="form-textarea"
                  value={form.additional_info}
                  onChange={(e) => setForm({ ...form, additional_info: e.target.value })}
                />
              </div>

              {error && <p className="form-error">{error}</p>}

              {!regResult && (
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={loading || !emailVerificationToken}
                >
                  {loading ? 'Creating Registration...' : 'Complete Registration'}
                </button>
              )}
            </form>

            {regResult && (
              <div className="card" style={{ borderColor: 'var(--forest)' }}>
                <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
                  Payment Summary
                </h3>
                <p style={{ margin: '0 0 6px' }}><strong>Student Name:</strong> {form.full_name}</p>
                <p style={{ margin: '0 0 6px' }}><strong>Verified Email:</strong> {form.email}</p>
                <p style={{ margin: '0 0 16px' }}><strong>Registration ID:</strong> {regResult.registrationId}</p>

                <button type="button" className="btn btn-primary" onClick={handleRazorpayPayment}>
                  <CreditCard size={17} /> PROCEED TO PAYMENT
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

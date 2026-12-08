import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  QrCode,
  Send,
  X,
} from 'lucide-react';

export default function PaymentGallery({ onOpenAdmin }) {
  const [gallery, setGallery] = useState({ activeQr: null, pendingQrs: [], completedQrs: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCompleted, setSelectedCompleted] = useState(null);

  const [amount, setAmount] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [payerName, setPayerName] = useState('');
  const [submitState, setSubmitState] = useState({ status: 'idle', message: '' });

  const carouselRef = useRef(null);

  const fetchGallery = useCallback(async () => {
    try {
      const res = await fetch('/api/payments/gallery');
      if (!res.ok) throw new Error('Failed to load payment QR codes.');
      const data = await res.json();
      setGallery({
        activeQr: data.activeQr || null,
        pendingQrs: data.pendingQrs || [],
        completedQrs: data.completedQrs || [],
      });
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to connect to payment server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGallery();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = () => {
      fetchGallery();
    };
    return () => ws.close();
  }, [fetchGallery]);

  const scrollCarousel = (direction) => {
    if (!carouselRef.current) return;
    const offset = direction === 'left' ? -320 : 320;
    carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const handleUtrSubmit = async (e) => {
    e.preventDefault();
    if (!gallery.activeQr) return;

    setSubmitState({ status: 'loading', message: '' });
    try {
      const res = await fetch('/api/payments/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qr_id: gallery.activeQr.id,
          amount: Number(amount),
          utr_number: utrNumber.trim(),
          user_id: payerName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');

      setAmount('');
      setUtrNumber('');
      setPayerName('');
      setSubmitState({
        status: 'success',
        message: 'UTR submitted! Your payment is PENDING Admin verification.',
      });
    } catch (err) {
      setSubmitState({ status: 'error', message: err.message });
    }
  };

  const { activeQr, pendingQrs, completedQrs } = gallery;
  const allOrdered = [
    ...(activeQr ? [activeQr] : []),
    ...pendingQrs,
    ...completedQrs,
  ];

  return (
    <section id="payments" className="section">
      <div className="container">
        <div
          className="section-header"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '16px',
            maxWidth: '100%',
          }}
        >
          <div>
            <span className="section-eyebrow">
              <QrCode size={15} aria-hidden="true" />
              Dynamic QR Payment System
            </span>
            <h2 className="section-title">Scan &amp; Pay Securely</h2>
            <p className="section-subtitle">
              Each QR code supports 13 verified successful transactions before automatically
              rotating to the next available QR.
            </p>
          </div>
          <button type="button" className="btn btn-outline" onClick={onOpenAdmin}>
            <Lock size={16} aria-hidden="true" />
            Admin Payment Dashboard
          </button>
        </div>

        {loading && <p style={{ color: 'var(--muted)' }}>Loading payment QR gallery...</p>}
        {error && (
          <div className="disclaimer-box" role="alert">
            <AlertCircle size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Prominent Active QR + UTR Submission */}
            {activeQr ? (
              <div className="card grid-2" style={{ marginBottom: '32px', alignItems: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                  <span
                    className="tag"
                    style={{
                      backgroundColor: 'var(--sage-light)',
                      color: 'var(--forest)',
                      fontWeight: 700,
                      marginBottom: '10px',
                      display: 'inline-block',
                    }}
                  >
                    ACTIVE QR CODE
                  </span>
                  <h3 style={{ margin: '4px 0 6px', color: 'var(--forest)', fontSize: '1.4rem' }}>
                    {activeQr.qr_name}
                  </h3>
                  {activeQr.account_details && (
                    <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: '0.9rem' }}>
                      {activeQr.account_details}
                    </p>
                  )}

                  <div
                    style={{
                      maxWidth: '280px',
                      margin: '0 auto 14px',
                      padding: '12px',
                      borderRadius: '16px',
                      backgroundColor: 'var(--cream)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <img
                      src={activeQr.qr_image_url}
                      alt={activeQr.qr_name}
                      style={{ width: '100%', borderRadius: '10px', objectFit: 'contain' }}
                    />
                  </div>

                  <p style={{ margin: '0 0 6px', fontWeight: 700, color: 'var(--forest)' }}>
                    Successful transactions: {activeQr.successful_transactions}/
                    {activeQr.max_transactions}
                  </p>
                  <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
                    Remaining: {activeQr.max_transactions - activeQr.successful_transactions}
                  </p>
                </div>

                <form onSubmit={handleUtrSubmit} noValidate>
                  <h3 style={{ margin: '0 0 8px', color: 'var(--forest)' }}>
                    Submit Payment Reference (UTR)
                  </h3>
                  <p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: '0.9rem' }}>
                    After completing your UPI payment on the active QR above, submit your UTR /
                    reference number. The transaction count updates only after Admin verification.
                  </p>

                  <div className="form-group">
                    <label htmlFor="pay-name" className="form-label">
                      Your Name (Optional)
                    </label>
                    <input
                      id="pay-name"
                      type="text"
                      className="form-input"
                      placeholder="e.g., Ananya"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="pay-amount" className="form-label">
                      Amount (INR)
                    </label>
                    <input
                      id="pay-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      className="form-input"
                      placeholder="e.g., 500"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="pay-utr" className="form-label">
                      UTR / Transaction Reference Number
                    </label>
                    <input
                      id="pay-utr"
                      type="text"
                      className="form-input"
                      placeholder="e.g., 432198765432"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      required
                    />
                  </div>

                  {submitState.status === 'error' && (
                    <p className="form-error" role="alert">
                      {submitState.message}
                    </p>
                  )}
                  {submitState.status === 'success' && (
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
                      {submitState.message}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitState.status === 'loading'}
                  >
                    <Send size={16} aria-hidden="true" />
                    {submitState.status === 'loading' ? 'Submitting...' : 'Submit UTR for Verification'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="card" style={{ textAlign: 'center', marginBottom: '32px' }}>
                <h3 style={{ color: 'var(--forest)', margin: '0 0 8px' }}>
                  Payment Temporarily Unavailable
                </h3>
                <p style={{ color: 'var(--muted)', margin: 0 }}>
                  No active QR code is currently available. Please ask the Admin to upload or
                  activate a new QR code.
                </p>
              </div>
            )}

            {/* Horizontal Scrollable QR Carousel */}
            {allOrdered.length > 0 && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '14px',
                  }}
                >
                  <h3 style={{ margin: 0, color: 'var(--forest)' }}>QR Rotation Queue</h3>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="hamburger-btn"
                      aria-label="Scroll QR carousel left"
                      onClick={() => scrollCarousel('left')}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      className="hamburger-btn"
                      aria-label="Scroll QR carousel right"
                      onClick={() => scrollCarousel('right')}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>

                <div
                  ref={carouselRef}
                  style={{
                    display: 'flex',
                    gap: '16px',
                    overflowX: 'auto',
                    scrollSnapType: 'x mandatory',
                    paddingBottom: '12px',
                  }}
                >
                  {allOrdered.map((qr) => {
                    const isCompleted = qr.status === 'COMPLETED';
                    const isActive = qr.status === 'ACTIVE';
                    return (
                      <div
                        key={qr.id}
                        className="card"
                        onClick={() => isCompleted && setSelectedCompleted(qr)}
                        role={isCompleted ? 'button' : undefined}
                        tabIndex={isCompleted ? 0 : undefined}
                        onKeyDown={(e) => {
                          if (isCompleted && (e.key === 'Enter' || e.key === ' ')) {
                            setSelectedCompleted(qr);
                          }
                        }}
                        style={{
                          minWidth: '240px',
                          maxWidth: '240px',
                          scrollSnapAlign: 'start',
                          cursor: isCompleted ? 'pointer' : 'default',
                          borderColor: isActive ? 'var(--forest)' : 'var(--border)',
                          opacity: qr.status === 'PENDING' ? 0.85 : 1,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '10px',
                          }}
                        >
                          <strong style={{ color: 'var(--forest)' }}>{qr.qr_name}</strong>
                          <span
                            className="tag"
                            style={{
                              margin: 0,
                              backgroundColor: isActive
                                ? 'var(--sage-light)'
                                : isCompleted
                                  ? 'var(--peach-soft)'
                                  : 'var(--cream)',
                            }}
                          >
                            {qr.status}
                          </span>
                        </div>

                        <img
                          src={qr.qr_image_url}
                          alt={qr.qr_name}
                          style={{
                            width: '100%',
                            height: '160px',
                            objectFit: 'contain',
                            borderRadius: '10px',
                            backgroundColor: 'var(--cream)',
                            marginBottom: '10px',
                          }}
                        />

                        <div style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                          {isCompleted ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <CheckCircle2 size={14} />
                              {qr.successful_transactions}/{qr.max_transactions} Completed (Click to view)
                            </span>
                          ) : isActive ? (
                            <span>
                              {qr.successful_transactions}/{qr.max_transactions} Verified &bull;{' '}
                              {qr.max_transactions - qr.successful_transactions} left
                            </span>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <Clock size={14} />
                              Waiting in queue (0/{qr.max_transactions})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Completed QR Read-Only Detail Modal */}
      {selectedCompleted && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="completed-qr-title"
          onClick={() => setSelectedCompleted(null)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              aria-label="Close completed QR details"
              onClick={() => setSelectedCompleted(null)}
            >
              <X size={18} />
            </button>

            <span className="section-eyebrow">TRANSACTIONS COMPLETED</span>
            <h3
              id="completed-qr-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.75rem',
                color: 'var(--forest)',
                margin: '4px 0 14px',
              }}
            >
              {selectedCompleted.qr_name}
            </h3>

            <img
              src={selectedCompleted.qr_image_url}
              alt={selectedCompleted.qr_name}
              style={{
                width: '200px',
                margin: '0 auto 16px',
                borderRadius: '12px',
                border: '1px solid var(--border)',
              }}
            />

            <p style={{ margin: '0 0 6px' }}>
              <strong>Total successful transactions:</strong>{' '}
              {selectedCompleted.successful_transactions}/{selectedCompleted.max_transactions}
            </p>
            <p style={{ margin: '0 0 6px' }}>
              <strong>Remaining transactions:</strong> 0
            </p>
            <p style={{ margin: '0 0 16px' }}>
              <strong>Completion date &amp; time:</strong>{' '}
              {selectedCompleted.completed_at
                ? new Date(selectedCompleted.completed_at).toLocaleString()
                : 'N/A'}
            </p>

            <div className="disclaimer-box">
              This QR code has completed all {selectedCompleted.max_transactions} transactions and
              is no longer available for new payments.
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

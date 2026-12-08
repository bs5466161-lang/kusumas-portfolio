import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ClipboardList,
  LayoutDashboard,
  Lock,
  LogOut,
  QrCode,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { detectAndCropQr } from '../utils/qrCropper';

export default function AdminPortal({ onNavigate }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('secure_admin_token') || '');
  const [adminUser, setAdminUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('secure_admin_user') || 'null');
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState('login'); // login | forgot | reset
  const [authForm, setAuthForm] = useState({
    username: '',
    email: '',
    password: '',
    confirm_password: '',
    reset_token: '',
  });
  const [authMsg, setAuthMsg] = useState('');
  const [authErr, setAuthErr] = useState('');

  const [tab, setTab] = useState('overview'); // overview | submissions | qrs | audit
  const [overview, setOverview] = useState({});
  const [qrs, setQrs] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [subFilter, setSubFilter] = useState({ status: 'ALL', qr_id: 'ALL', search: '' });
  const [selectedSub, setSelectedSub] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // QR Upload & Auto-Crop state
  const [qrName, setQrName] = useState('QR 01');
  const [origPayUrl, setOrigPayUrl] = useState('');
  const [txLimit, setTxLimit] = useState(13);
  const [origFile, setOrigFile] = useState(null);
  const [cropPreview, setCropPreview] = useState('');
  const [cropBlob, setCropBlob] = useState(null);
  const [cropStatus, setCropStatus] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    const [ovRes, qrRes, subRes, logRes] = await Promise.all([
      fetch('/api/admin/overview', { headers }),
      fetch('/api/admin/qrs', { headers }),
      fetch(
        `/api/admin/submissions?status=${encodeURIComponent(subFilter.status)}&qr_id=${encodeURIComponent(subFilter.qr_id)}&search=${encodeURIComponent(subFilter.search)}`,
        { headers }
      ),
      fetch('/api/admin/audit-logs', { headers }),
    ]);

    if (ovRes.status === 401) {
      sessionStorage.removeItem('secure_admin_token');
      setToken('');
      return;
    }

    if (ovRes.ok) setOverview(await ovRes.json());
    if (qrRes.ok) setQrs((await qrRes.json()).qrs || []);
    if (subRes.ok) setSubmissions((await subRes.json()).submissions || []);
    if (logRes.ok) setAuditLogs((await logRes.json()).logs || []);
  }, [token, subFilter]);

  useEffect(() => {
    loadDashboard();
    if (!token) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = () => loadDashboard();
    return () => ws.close();
  }, [token, loadDashboard]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthErr('');
    setAuthMsg('');

    const endpointMap = {
      login: '/api/admin/auth/login',
      forgot: '/api/admin/auth/forgot-password',
      reset: '/api/admin/auth/reset-password',
    };

    const headers = { 'Content-Type': 'application/json' };

    const res = await fetch(endpointMap[authMode], {
      method: 'POST',
      headers,
      body: JSON.stringify({
        username: authForm.username,
        email: authForm.email,
        password: authForm.password,
        confirm_password: authForm.confirm_password,
        token: authForm.reset_token,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthErr(data.error || 'Request failed.');
      return;
    }

    if (authMode === 'login') {
      sessionStorage.setItem('secure_admin_token', data.token);
      sessionStorage.setItem('secure_admin_user', JSON.stringify(data.admin));
      setToken(data.token);
      setAdminUser(data.admin);
    } else if (authMode === 'forgot') {
      setAuthMsg(data.message);
      setAuthMode('reset');
    } else {
      setAuthMsg(data.message);
      setAuthMode('login');
    }
  };

  const handleQrFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOrigFile(file);
    setCropStatus('Detecting QR boundaries...');
    try {
      const result = await detectAndCropQr(file);
      setCropPreview(result.previewUrl);
      setCropBlob(result.croppedBlob);
      if (result.decodedUrl && !origPayUrl) {
        setOrigPayUrl(result.decodedUrl);
      }
      setCropStatus(
        result.detected
          ? 'QR code detected and cropped with quiet-zone padding.'
          : 'Auto-detection could not isolate QR; using original image.'
      );
    } catch {
      setCropStatus('Could not process image.');
    }
  };

  const handleQrUpload = async (e) => {
    e.preventDefault();
    if (!origFile || !cropBlob) return;
    const fd = new FormData();
    fd.append('original_image', origFile);
    fd.append('cropped_image', cropBlob, 'cropped-qr.png');
    fd.append('qr_name', qrName);
    fd.append('original_payment_url', origPayUrl);
    fd.append('transaction_limit', String(txLimit));

    const res = await fetch('/api/admin/qrs', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const data = await res.json();
    if (res.ok) {
      setActionMsg(`Uploaded ${data.qr_name} (${data.status}).`);
      setOrigFile(null);
      setCropPreview('');
      setCropBlob(null);
      setCropStatus('');
      loadDashboard();
    } else {
      setActionMsg(data.error || 'Upload failed.');
    }
  };

  const handleVerifySubmission = async (id, action) => {
    const res = await fetch(`/api/admin/submissions/${id}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, rejection_reason: rejectReason }),
    });
    const data = await res.json();
    setActionMsg(data.message || data.error);
    if (res.ok) {
      setSelectedSub(null);
      setRejectReason('');
      loadDashboard();
    }
  };

  if (!token) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'linear-gradient(135deg, var(--cream) 0%, var(--sage-light) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
        }}
      >
        <div
          className="card"
          style={{
            width: 'min(440px, 100%)',
            padding: '36px 30px',
            borderRadius: '24px',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div
              className="icon-box"
              style={{ margin: '0 auto 12px', width: '54px', height: '54px', borderRadius: '16px' }}
            >
              <Lock size={24} />
            </div>
            <span className="section-eyebrow" style={{ marginBottom: '4px' }}>
              Private Admin Portal
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '2rem',
                margin: '0',
                color: 'var(--forest)',
              }}
            >
              {authMode === 'login' && 'Admin Sign In'}
              {authMode === 'forgot' && 'Forgot Password'}
              {authMode === 'reset' && 'Reset Password'}
            </h2>
          </div>

          <form onSubmit={handleAuthSubmit}>
            {authMode === 'login' && (
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  value={authForm.username}
                  onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                  required
                />
              </div>
            )}

            {authMode === 'forgot' && (
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  required
                />
              </div>
            )}

            {authMode === 'reset' && (
              <div className="form-group">
                <label className="form-label">Reset Token</label>
                <input
                  type="text"
                  className="form-input"
                  value={authForm.reset_token}
                  onChange={(e) => setAuthForm({ ...authForm, reset_token: e.target.value })}
                  required
                />
              </div>
            )}

            {authMode !== 'forgot' && (
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  required
                />
              </div>
            )}

            {authMode === 'reset' && (
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={authForm.confirm_password}
                  onChange={(e) => setAuthForm({ ...authForm, confirm_password: e.target.value })}
                  required
                />
              </div>
            )}

            {authErr && <p className="form-error">{authErr}</p>}
            {authMsg && <p style={{ color: 'var(--forest)', fontWeight: 600 }}>{authMsg}</p>}

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              {authMode === 'login' && 'Sign In'}
              {authMode === 'forgot' && 'Request Reset Token'}
              {authMode === 'reset' && 'Reset Password'}
            </button>
          </form>

          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
            {authMode !== 'login' ? (
              <button type="button" className="nav-link" onClick={() => setAuthMode('login')}>
                Back to Sign In
              </button>
            ) : (
              <button type="button" className="nav-link" onClick={() => setAuthMode('forgot')}>
                Forgot Password?
              </button>
            )}
            <button type="button" className="nav-link" onClick={() => onNavigate('/payment')}>
              Public Payment Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--cream)' }}>
      <header className="navbar">
        <div className="container navbar-inner">
          <strong style={{ color: 'var(--forest)', fontSize: '1.15rem' }}>
            Secure Admin Management Portal
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
              {adminUser?.full_name} ({adminUser?.role})
            </span>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '7px 14px', fontSize: '0.84rem' }}
              onClick={() => {
                sessionStorage.removeItem('secure_admin_token');
                setToken('');
              }}
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="container" style={{ paddingTop: '28px', paddingBottom: '64px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '24px' }}>
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'submissions', label: 'Payment Submissions', icon: ClipboardList },
            { id: 'qrs', label: 'QR Management', icon: QrCode },
            { id: 'audit', label: 'Audit Logs', icon: ShieldAlert },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`btn ${tab === item.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </div>

        {actionMsg && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              backgroundColor: 'var(--sage-light)',
              color: 'var(--forest)',
              fontWeight: 600,
              marginBottom: '20px',
            }}
          >
            {actionMsg}
          </div>
        )}

        {tab === 'overview' && (
          <div className="grid-3">
            {[
              ['Total QR Codes', overview.totalQrs ?? 0],
              ['Active QR Codes', overview.activeQrs ?? 0],
              ['Completed QR Codes', overview.completedQrs ?? 0],
              ['Total QR Scans', overview.totalScans ?? 0],
              ['Total Submissions', overview.totalSubmissions ?? 0],
              ['Pending Verification', overview.pendingCount ?? 0],
              ['Verified Payments', overview.verifiedCount ?? 0],
              ['Rejected Payments', overview.rejectedCount ?? 0],
              ['Total Verified Amount', `₹${overview.totalVerifiedAmount ?? 0}`],
            ].map(([label, val]) => (
              <div
                key={label}
                className="card"
                style={{
                  borderTop: '4px solid var(--sage)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--muted)' }}>
                  {label}
                </span>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '2.35rem',
                    fontWeight: 700,
                    color: 'var(--forest)',
                    marginTop: '6px',
                  }}
                >
                  {val}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'submissions' && (
          <div className="card">
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <select
                className="form-input"
                style={{ width: 'auto' }}
                value={subFilter.status}
                onChange={(e) => setSubFilter({ ...subFilter, status: e.target.value })}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING VERIFICATION">Pending Verification</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <input
                type="text"
                className="form-input"
                style={{ maxWidth: '260px' }}
                placeholder="Search name, mobile, UTR..."
                value={subFilter.search}
                onChange={(e) => setSubFilter({ ...subFilter, search: e.target.value })}
              />
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '10px' }}>Customer</th>
                    <th style={{ padding: '10px' }}>Mobile</th>
                    <th style={{ padding: '10px' }}>Amount</th>
                    <th style={{ padding: '10px' }}>UTR</th>
                    <th style={{ padding: '10px' }}>QR</th>
                    <th style={{ padding: '10px' }}>Status</th>
                    <th style={{ padding: '10px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px' }}>{s.customer_name}</td>
                      <td style={{ padding: '10px' }}>{s.mobile_number}</td>
                      <td style={{ padding: '10px' }}>₹{s.amount}</td>
                      <td style={{ padding: '10px' }}>
                        <code>{s.utr_number}</code>
                      </td>
                      <td style={{ padding: '10px' }}>{s.qr_name}</td>
                      <td style={{ padding: '10px' }}>
                        <span className="tag" style={{ margin: 0 }}>{s.status}</span>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                          onClick={() => setSelectedSub(s)}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'qrs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <form className="card" onSubmit={handleQrUpload}>
              <h3 style={{ margin: '0 0 14px', color: 'var(--forest)' }}>
                Upload &amp; Auto-Crop QR Code
              </h3>
              <div className="grid-3" style={{ gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">QR Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={qrName}
                    onChange={(e) => setQrName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Destination URL (Auto-decoded if present)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={origPayUrl}
                    onChange={(e) => setOrigPayUrl(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Transaction Limit</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={txLimit}
                    onChange={(e) => setTxLimit(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={handleQrFileSelect}
                  required
                />
              </div>
              {cropStatus && <p style={{ fontSize: '0.88rem', color: 'var(--forest)' }}>{cropStatus}</p>}
              {cropPreview && (
                <img
                  src={cropPreview}
                  alt="Cropped QR preview"
                  style={{ width: '180px', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '12px' }}
                />
              )}
              <button type="submit" className="btn btn-primary">
                <Upload size={16} /> Save Cropped QR
              </button>
            </form>

            <div className="grid-3">
              {qrs.map((qr) => (
                <div key={qr.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <strong>{qr.qr_name}</strong>
                    <span className="tag" style={{ margin: 0 }}>{qr.status}</span>
                  </div>
                  <img
                    src={qr.cropped_image_url}
                    alt={qr.qr_name}
                    style={{ width: '100%', height: '140px', objectFit: 'contain', marginBottom: '10px' }}
                  />
                  <p style={{ margin: '0 0 4px', fontSize: '0.86rem' }}>
                    Scans: <strong>{qr.scan_count}</strong>
                  </p>
                  <p style={{ margin: '0 0 6px', fontSize: '0.86rem' }}>
                    Verified: <strong>{qr.verified_transaction_count}/{qr.transaction_limit}</strong>
                  </p>
                  <div
                    style={{
                      height: '7px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--cream)',
                      overflow: 'hidden',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, (qr.verified_transaction_count / qr.transaction_limit) * 100)}%`,
                        backgroundColor: qr.status === 'COMPLETED' ? 'var(--peach)' : 'var(--forest)',
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'audit' && (
          <div className="card">
            <h3 style={{ margin: '0 0 14px', color: 'var(--forest)' }}>Audit Logs</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.86rem' }}>
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--cream)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <strong>{log.action}</strong> ({log.entity_type}: {log.entity_id}) &bull;{' '}
                  {new Date(log.created_at).toLocaleString()}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedSub && (
        <div className="modal-backdrop" onClick={() => setSelectedSub(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setSelectedSub(null)}>
              <X size={18} />
            </button>
            <h3 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>Review Payment Submission</h3>
            <p><strong>Customer:</strong> {selectedSub.customer_name} ({selectedSub.mobile_number})</p>
            <p><strong>Amount:</strong> ₹{selectedSub.amount}</p>
            <p><strong>UTR:</strong> <code>{selectedSub.utr_number}</code></p>
            <p><strong>QR:</strong> {selectedSub.qr_name}</p>
            <img
              src={selectedSub.screenshot_url}
              alt="Payment screenshot"
              style={{ maxHeight: '260px', borderRadius: '10px', marginBottom: '14px' }}
            />
            {selectedSub.status === 'PENDING VERIFICATION' && (
              <>
                <div className="form-group">
                  <label className="form-label">Rejection Reason (required if rejecting)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleVerifySubmission(selectedSub.id, 'VERIFIED')}
                  >
                    <Check size={16} /> VERIFY PAYMENT
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => handleVerifySubmission(selectedSub.id, 'REJECTED')}
                  >
                    REJECT PAYMENT
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

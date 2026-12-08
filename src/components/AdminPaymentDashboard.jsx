import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Lock,
  LogOut,
  Play,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export default function AdminPaymentDashboard({ onClose }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('admin_qr_token') || '');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [data, setData] = useState({ qrs: [], transactions: [], settings: null, auditLogs: [] });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [uploadFiles, setUploadFiles] = useState([]);
  const [qrName, setQrName] = useState('QR');
  const [accountDetails, setAccountDetails] = useState('');
  const [maxTx, setMaxTx] = useState(13);
  const [feedback, setFeedback] = useState('');

  const fetchAdminData = useCallback(async () => {
    if (!token) return;
    const res = await fetch('/api/admin/qrs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      sessionStorage.removeItem('admin_qr_token');
      setToken('');
      return;
    }
    if (res.ok) {
      setData(await res.json());
    }
  }, [token]);

  useEffect(() => {
    fetchAdminData();
    if (!token) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = () => fetchAdminData();
    return () => ws.close();
  }, [token, fetchAdminData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const json = await res.json();
    if (!res.ok) {
      setAuthError(json.error || 'Login failed.');
      return;
    }
    sessionStorage.setItem('admin_qr_token', json.token);
    setToken(json.token);
    setPassword('');
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFiles.length) return;
    const formData = new FormData();
    for (const file of uploadFiles) {
      formData.append('qr_images', file);
    }
    formData.append('qr_name', qrName);
    formData.append('account_details', accountDetails);
    formData.append('max_transactions', String(maxTx));

    const res = await fetch('/api/admin/qrs', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const json = await res.json();
    if (res.ok) {
      setUploadFiles([]);
      setFeedback(`Uploaded ${json.created.length} QR code(s).`);
      fetchAdminData();
    } else {
      setFeedback(json.error || 'Upload failed.');
    }
  };

  const handleVerifyTx = async (txId, status) => {
    const res = await fetch(`/api/admin/transactions/${txId}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    setFeedback(json.message || json.error);
    fetchAdminData();
  };

  const handleActivate = async (id) => {
    const res = await fetch(`/api/admin/qrs/${id}/activate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    setFeedback(json.message || json.error);
    fetchAdminData();
  };

  const handleDelete = async (id) => {
    const res = await fetch(`/api/admin/qrs/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    setFeedback(json.message || json.error);
    fetchAdminData();
  };

  const activeQr = data.qrs.find((q) => q.status === 'ACTIVE');
  const filteredQrs =
    statusFilter === 'ALL' ? data.qrs : data.qrs.filter((q) => q.status === statusFilter);
  const pendingTxs = data.transactions.filter((t) => t.transaction_status === 'PENDING');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Payment Management Dashboard"
      onClick={onClose}
    >
      <div
        className="modal-content"
        style={{ width: 'min(1040px, 100%)', maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="Close Admin Dashboard" onClick={onClose}>
          <X size={18} />
        </button>

        {!token ? (
          <form onSubmit={handleLogin} style={{ maxWidth: '400px', margin: '20px auto' }}>
            <span className="section-eyebrow">
              <Lock size={14} /> Admin Authentication
            </span>
            <h3 style={{ margin: '4px 0 14px', color: 'var(--forest)' }}>
              Sign In to Payment Management
            </h3>
            <div className="form-group">
              <label htmlFor="admin-pass" className="form-label">
                Admin Password (default: admin123)
              </label>
              <input
                id="admin-pass"
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {authError && <p className="form-error">{authError}</p>}
            <button type="submit" className="btn btn-primary">
              Sign In
            </button>
          </form>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                marginBottom: '20px',
                paddingRight: '40px',
              }}
            >
              <div>
                <span className="section-eyebrow">Admin Payment Management</span>
                <h3 style={{ margin: 0, color: 'var(--forest)', fontSize: '1.6rem' }}>
                  QR Rotation &amp; Verification Console
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  sessionStorage.removeItem('admin_qr_token');
                  setToken('');
                }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>

            {feedback && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--sage-light)',
                  color: 'var(--forest)',
                  fontWeight: 600,
                  marginBottom: '16px',
                  fontSize: '0.9rem',
                }}
              >
                {feedback}
              </div>
            )}

            {/* Active QR Banner */}
            {activeQr && (
              <div
                className="card"
                style={{
                  backgroundColor: 'var(--cream)',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <img
                  src={activeQr.qr_image_url}
                  alt={activeQr.qr_name}
                  style={{ width: '72px', height: '72px', objectFit: 'contain', borderRadius: '8px' }}
                />
                <div>
                  <span className="tag" style={{ backgroundColor: 'var(--sage-light)', margin: 0 }}>
                    CURRENTLY ACTIVE
                  </span>
                  <h4 style={{ margin: '4px 0', color: 'var(--forest)' }}>{activeQr.qr_name}</h4>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--muted)' }}>
                    Verified: {activeQr.successful_transactions}/{activeQr.max_transactions} &bull;
                    Remaining: {activeQr.max_transactions - activeQr.successful_transactions}
                  </p>
                </div>
              </div>
            )}

            {/* Upload Form */}
            <form onSubmit={handleUpload} className="card" style={{ marginBottom: '20px' }}>
              <h4 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
                Upload QR Code Images (PNG, JPG, JPEG)
              </h4>
              <div className="grid-3" style={{ gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">QR Name / Prefix</label>
                  <input
                    type="text"
                    className="form-input"
                    value={qrName}
                    onChange={(e) => setQrName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Account Details (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="UPI ID or Account Name"
                    value={accountDetails}
                    onChange={(e) => setAccountDetails(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Max Transactions</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={maxTx}
                    onChange={(e) => setMaxTx(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  multiple
                  onChange={(e) => setUploadFiles(Array.from(e.target.files || []))}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary">
                <Upload size={16} />
                Upload QR(s)
              </button>
            </form>

            {/* Pending UTR Verifications */}
            <div className="card" style={{ marginBottom: '20px' }}>
              <h4 style={{ margin: '0 0 12px', color: 'var(--forest)' }}>
                Pending UTR Verifications ({pendingTxs.length})
              </h4>
              {pendingTxs.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
                  No pending transactions awaiting verification.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pendingTxs.map((tx) => (
                    <div
                      key={tx.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--cream)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div>
                        <strong>{tx.qr_name}</strong> &bull; ₹{tx.amount} &bull; UTR:{' '}
                        <code>{tx.utr_number}</code>
                        {tx.user_id && <span style={{ color: 'var(--muted)' }}> ({tx.user_id})</span>}
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                          onClick={() => handleVerifyTx(tx.id, 'SUCCESS')}
                        >
                          <Check size={14} /> Verify SUCCESS
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                          onClick={() => handleVerifyTx(tx.id, 'REJECTED')}
                        >
                          <ShieldAlert size={14} /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* QR List */}
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <h4 style={{ margin: 0, color: 'var(--forest)' }}>All QR Codes ({data.qrs.length})</h4>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {['ALL', 'ACTIVE', 'PENDING', 'COMPLETED', 'DISABLED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`tag`}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: statusFilter === st ? 'var(--forest)' : 'var(--cream)',
                        color: statusFilter === st ? 'var(--white)' : 'var(--forest)',
                      }}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid-3">
                {filteredQrs.map((qr) => (
                  <div
                    key={qr.id}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--cream)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <strong>{qr.qr_name}</strong>
                      <span className="tag" style={{ margin: 0 }}>{qr.status}</span>
                    </div>
                    <img
                      src={qr.qr_image_url}
                      alt={qr.qr_name}
                      style={{ width: '100%', height: '120px', objectFit: 'contain', marginBottom: '8px' }}
                    />
                    <p style={{ margin: '0 0 10px', fontSize: '0.85rem', color: 'var(--muted)' }}>
                      {qr.successful_transactions}/{qr.max_transactions} Verified
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {qr.status === 'PENDING' && !activeQr && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                          onClick={() => handleActivate(qr.id)}
                        >
                          <Play size={13} /> Activate
                        </button>
                      )}
                      {(qr.status === 'PENDING' || qr.status === 'DISABLED') && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                          onClick={() => handleDelete(qr.id)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

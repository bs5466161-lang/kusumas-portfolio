import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import nodemailer from 'nodemailer';
import db from './db.js';

if (fs.existsSync(path.join(process.cwd(), '.env'))) {
  process.loadEnvFile();
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, 'uploads');
const qrUploadsDir = path.join(uploadsDir, 'qrs');
const screenshotUploadsDir = path.join(uploadsDir, 'screenshots');

for (const dir of [uploadsDir, qrUploadsDir, screenshotUploadsDir]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const PORT = process.env.PORT || 4000;
const sessions = new Map(); // token -> { id, email, full_name, role }

let initialSetupToken = process.env.ADMIN_SETUP_TOKEN || '';
const adminCountRow = db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
if (adminCountRow.count === 0 && !initialSetupToken) {
  initialSetupToken = crypto.randomBytes(12).toString('hex');
  console.log(`\n[SETUP] No Admin account exists. One-time Admin Setup Token: ${initialSetupToken}\n`);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return keyBuf.length === derived.length && crypto.timingSafeEqual(derived, keyBuf);
}

function isStrongPassword(pw) {
  return (
    typeof pw === 'string' &&
    pw.length >= 8 &&
    /[A-Z]/.test(pw) &&
    /[a-z]/.test(pw) &&
    /[0-9]/.test(pw)
  );
}

const app = express();
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));

const qrStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, qrUploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `qr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const screenshotStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, screenshotUploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `shot-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const uploadQr = multer({
  storage: qrStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/jpg'].includes(file.mimetype);
    cb(ok ? null : new Error('Only PNG, JPG, and JPEG images are allowed for QR codes.'), ok);
  },
});

const uploadScreenshot = multer({
  storage: screenshotStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.mimetype);
    cb(ok ? null : new Error('Only JPG, JPEG, PNG, and WEBP screenshots are allowed.'), ok);
  },
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastUpdate(type, payload = {}) {
  const msg = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const session = sessions.get(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
  req.admin = session;
  next();
}

function logAudit(adminId, action, entityType, entityId, oldValue = null, newValue = null) {
  db.prepare(
    `INSERT INTO payment_audit_logs (admin_id, action, entity_type, entity_id, old_value, new_value, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    adminId || null,
    action,
    entityType,
    String(entityId),
    oldValue ? JSON.stringify(oldValue) : '',
    newValue ? JSON.stringify(newValue) : '',
    new Date().toISOString()
  );
}

// --- ADMIN AUTH ---
app.get('/api/admin/auth/status', (_req, res) => {
  const row = db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
  res.json({ hasAdmin: row.count > 0 });
});

app.post('/api/admin/auth/register', (req, res) => {
  const { full_name, email, password, confirm_password, setup_token } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(full_name || '').trim();

  if (!cleanName || !cleanEmail || !password || password !== confirm_password) {
    return res.status(400).json({ error: 'Valid name, email, and matching passwords are required.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
    });
  }

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
  let role = 'ADMIN';
  let authorizedBy = null;

  if (countRow.count === 0) {
    if (!setup_token || setup_token !== initialSetupToken) {
      return res.status(403).json({ error: 'Invalid one-time setup token.' });
    }
    role = 'OWNER';
  } else {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const session = sessions.get(token);
    if (!session) {
      return res.status(403).json({ error: 'Existing Admin authorization is required to register new Admins.' });
    }
    authorizedBy = session.id;
  }

  const existing = db.prepare('SELECT id FROM admin_users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An Admin with this email already exists.' });
  }

  const id = `adm_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO admin_users (id, full_name, email, password_hash, role, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?)`
  ).run(id, cleanName, cleanEmail, hashPassword(password), role, now);

  if (role === 'OWNER') initialSetupToken = '';
  logAudit(authorizedBy || id, 'ADMIN_REGISTERED', 'admin_users', id, null, { email: cleanEmail, role });

  res.status(201).json({ message: 'Admin account registered successfully.', role });
});

app.post('/api/admin/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPass = process.env.ADMIN_PASSWORD;

  if (!expectedUser || !expectedPass || username !== expectedUser || password !== expectedPass) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const sessionUser = { id: 'admin_owner', full_name: expectedUser, email: process.env.ADMIN_EMAIL || '', role: 'OWNER' };
  sessions.set(token, sessionUser);
  res.json({ token, admin: sessionUser });
});

app.post('/api/admin/auth/logout', requireAdmin, (req, res) => {
  const token = (req.headers.authorization || '').slice(7);
  sessions.delete(token);
  res.json({ message: 'Logged out.' });
});

app.post('/api/admin/auth/forgot-password', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const admin = db.prepare('SELECT id FROM admin_users WHERE email = ?').get(cleanEmail);
  if (admin) {
    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_reset_tokens (token, admin_id, expires_at, used) VALUES (?, ?, ?, 0)').run(
      token,
      admin.id,
      expiresAt
    );
    console.log(`\n[PASSWORD RESET] Token for ${cleanEmail}: ${token}\n`);
  }
  res.json({ message: 'If an account exists for that email, a password reset token has been issued.' });
});

app.post('/api/admin/auth/reset-password', (req, res) => {
  const { token, password, confirm_password } = req.body || {};
  if (!token || !password || password !== confirm_password) {
    return res.status(400).json({ error: 'Valid token and matching passwords are required.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 8 chars with upper, lower, and number.' });
  }

  const row = db.prepare('SELECT * FROM password_reset_tokens WHERE token = ? AND used = 0').get(token);
  if (!row || new Date(row.expires_at) < new Date()) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }

  db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.admin_id);
  db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE token = ?').run(token);
  res.json({ message: 'Password reset successfully. You may now sign in.' });
});

// --- PUBLIC SCAN TRACKING & PAYMENT PORTAL ---
const studentRegLimits = new Map(); // key -> { count, resetAt }

app.post('/api/payments/register-student', async (req, res) => {
  const { full_name, email, mobile_number } = req.body || {};
  const cleanName = String(full_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanMobile = String(mobile_number || '').trim();

  if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Valid full name and email address are required.' });
  }
  if (cleanMobile && !/^\+?[0-9]{10,15}$/.test(cleanMobile)) {
    return res.status(400).json({ error: 'Mobile number must be 10–15 digits.' });
  }

  // Rate limit: max 3 registration/verification requests per 15 minutes per email/IP
  const rateKey = `${req.ip}:${cleanEmail}`;
  const now = Date.now();
  const entry = studentRegLimits.get(rateKey);
  if (entry && entry.resetAt > now) {
    if (entry.count >= 3) {
      return res.status(429).json({
        error: 'Too many verification requests. Please wait 15 minutes before trying again.',
      });
    }
    entry.count += 1;
  } else {
    studentRegLimits.set(rateKey, { count: 1, resetAt: now + 15 * 60 * 1000 });
  }

  const apiKey = process.env.MAILERLITE_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'MailerLite API key is not configured on the server.' });
  }

  try {
    const mlRes = await fetch('https://connect.mailerlite.com/api/subscribers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        email: cleanEmail,
        fields: {
          name: cleanName,
          phone: cleanMobile || undefined,
        },
        status: 'unconfirmed',
      }),
    });

    const mlData = await mlRes.json().catch(() => ({}));
    if (!mlRes.ok) {
      return res.status(mlRes.status).json({
        error: mlData.message || 'Failed to register student with MailerLite.',
      });
    }

    res.status(201).json({
      message: 'Student registered! Please check your email to verify your address.',
      subscriberId: mlData?.data?.id || null,
    });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Failed to reach MailerLite API.' });
  }
});

app.get('/api/scan/:qrId', (req, res) => {
  const { qrId } = req.params;
  const qr = db.prepare('SELECT * FROM payment_qrs WHERE id = ?').get(qrId);
  if (!qr || qr.status !== 'ACTIVE') {
    return res.redirect('/payment?qr_unavailable=1');
  }

  const sessionId = String(req.query.s || crypto.randomBytes(8).toString('hex'));
  const now = new Date().toISOString();
  try {
    db.prepare(
      'INSERT INTO qr_scan_events (id, qr_id, scan_session_id, scanned_at, session_metadata) VALUES (?, ?, ?, ?, ?)'
    ).run(`scan_${crypto.randomUUID()}`, qrId, sessionId, now, JSON.stringify({ ua: req.headers['user-agent'] || '' }));
    db.prepare('UPDATE payment_qrs SET scan_count = scan_count + 1 WHERE id = ?').run(qrId);
    broadcastUpdate('SCAN_RECORDED', { qrId });
  } catch {
    // Duplicate scan_session_id ignored
  }

  if (qr.original_payment_url) {
    return res.redirect(qr.original_payment_url);
  }
  return res.redirect(`/payment?scanned=${qrId}&session=${sessionId}`);
});

app.get('/api/payments/public', (_req, res) => {
  const activeQr = db
    .prepare(
      "SELECT id, qr_name, cropped_image_url, tracking_url, original_payment_url FROM payment_qrs WHERE status = 'ACTIVE' LIMIT 1"
    )
    .get();
  const pendingQrs = db
    .prepare(
      "SELECT id, qr_name, cropped_image_url FROM payment_qrs WHERE status = 'PENDING' ORDER BY display_order ASC"
    )
    .all();

  res.json({ activeQr: activeQr || null, upcomingCount: pendingQrs.length });
});

app.post('/api/payments/submit', uploadScreenshot.single('screenshot'), (req, res) => {
  const { qr_id, customer_name, mobile_number, email, amount, utr_number, scan_session_id } = req.body || {};
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Payment screenshot is required (JPG, JPEG, PNG, or WEBP).' });
  }

  const cleanName = String(customer_name || '').trim();
  const cleanMobile = String(mobile_number || '').trim();
  const cleanUtr = String(utr_number || '').trim();
  const numAmount = Number(amount);

  if (!cleanName || !/^\+?[0-9]{10,15}$/.test(cleanMobile)) {
    return res.status(400).json({ error: 'Valid full name and 10–15 digit mobile number are required.' });
  }
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Payment amount must be a positive number.' });
  }
  if (!/^[A-Za-z0-9]{6,40}$/.test(cleanUtr)) {
    return res.status(400).json({ error: 'UTR / Reference number must be 6–40 alphanumeric characters.' });
  }

  const qr = db.prepare('SELECT id, status FROM payment_qrs WHERE id = ?').get(qr_id);
  if (!qr || qr.status !== 'ACTIVE') {
    return res.status(400).json({ error: 'Submissions are only accepted for the currently active QR code.' });
  }

  const dupUtr = db.prepare('SELECT id FROM payment_submissions WHERE utr_number = ?').get(cleanUtr);
  if (dupUtr) {
    return res.status(409).json({ error: 'This UTR / reference number has already been submitted.' });
  }

  const id = `sub_${crypto.randomUUID()}`;
  const screenshotUrl = `/uploads/screenshots/${file.filename}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO payment_submissions (id, qr_id, customer_name, mobile_number, email, amount, utr_number, screenshot_url, scan_session_id, status, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING VERIFICATION', ?)`
  ).run(id, qr_id, cleanName, cleanMobile, String(email || '').trim(), numAmount, cleanUtr, screenshotUrl, String(scan_session_id || ''), now);

  broadcastUpdate('NEW_SUBMISSION', { id, qr_id });
  res.status(201).json({
    message: 'Your payment details have been submitted successfully. Your transaction is pending verification.',
    submissionId: id,
  });
});

// --- PRIVATE ADMIN PORTAL ---
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const qrStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalQrs,
        SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeQrs,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completedQrs,
        COALESCE(SUM(scan_count), 0) AS totalScans
       FROM payment_qrs`
    )
    .get();

  const subStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalSubmissions,
        SUM(CASE WHEN status = 'PENDING VERIFICATION' THEN 1 ELSE 0 END) AS pendingCount,
        SUM(CASE WHEN status = 'VERIFIED' THEN 1 ELSE 0 END) AS verifiedCount,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) AS rejectedCount,
        COALESCE(SUM(CASE WHEN status = 'VERIFIED' THEN amount ELSE 0 END), 0) AS totalVerifiedAmount
       FROM payment_submissions`
    )
    .get();

  res.json({ ...qrStats, ...subStats });
});

app.get('/api/admin/qrs', requireAdmin, (_req, res) => {
  const qrs = db.prepare('SELECT * FROM payment_qrs ORDER BY display_order ASC, created_at ASC').all();
  res.json({ qrs });
});

app.post(
  '/api/admin/qrs',
  requireAdmin,
  uploadQr.fields([
    { name: 'original_image', maxCount: 1 },
    { name: 'cropped_image', maxCount: 1 },
  ]),
  (req, res) => {
    const origFile = req.files?.original_image?.[0];
    const cropFile = req.files?.cropped_image?.[0];
    if (!origFile || !cropFile) {
      return res.status(400).json({ error: 'Both original and cropped QR images are required.' });
    }

    const qrName = String(req.body.qr_name || 'QR Code').trim();
    const origPayUrl = String(req.body.original_payment_url || '').trim();
    const limit = Math.max(1, parseInt(req.body.transaction_limit, 10) || 13);
    const now = new Date().toISOString();

    const maxOrder = db.prepare('SELECT COALESCE(MAX(display_order), 0) AS m FROM payment_qrs').get().m;
    const activeExists = db.prepare("SELECT id FROM payment_qrs WHERE status = 'ACTIVE'").get();
    const id = `qr_${crypto.randomUUID()}`;
    const status = activeExists ? 'PENDING' : 'ACTIVE';
    const trackingUrl = `/api/scan/${id}`;

    db.prepare(
      `INSERT INTO payment_qrs (id, qr_name, original_image_url, cropped_image_url, original_payment_url, tracking_url, scan_count, verified_transaction_count, transaction_limit, status, display_order, created_at, activated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`
    ).run(
      id,
      qrName,
      `/uploads/qrs/${origFile.filename}`,
      `/uploads/qrs/${cropFile.filename}`,
      origPayUrl,
      trackingUrl,
      limit,
      status,
      maxOrder + 1,
      now,
      status === 'ACTIVE' ? now : null
    );

    logAudit(req.admin.id, 'QR_CREATED', 'payment_qrs', id, null, { qr_name: qrName, status, limit });
    broadcastUpdate('QRS_UPDATED', { id, status });
    res.status(201).json({ id, qr_name: qrName, status });
  }
);

app.patch('/api/admin/qrs/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { qr_name, status } = req.body || {};
  const qr = db.prepare('SELECT * FROM payment_qrs WHERE id = ?').get(id);
  if (!qr) return res.status(404).json({ error: 'QR not found.' });

  if (qr_name) {
    db.prepare('UPDATE payment_qrs SET qr_name = ? WHERE id = ?').run(String(qr_name).trim(), id);
    logAudit(req.admin.id, 'QR_RENAMED', 'payment_qrs', id, { qr_name: qr.qr_name }, { qr_name });
  }

  if (status && status !== qr.status) {
    if (status === 'ACTIVE') {
      const active = db.prepare("SELECT id FROM payment_qrs WHERE status = 'ACTIVE'").get();
      if (active) return res.status(400).json({ error: 'Another QR is currently ACTIVE.' });
      db.prepare("UPDATE payment_qrs SET status = 'ACTIVE', activated_at = ? WHERE id = ?").run(
        new Date().toISOString(),
        id
      );
    } else if (status === 'DISABLED' && qr.status === 'PENDING') {
      db.prepare("UPDATE payment_qrs SET status = 'DISABLED' WHERE id = ?").run(id);
    } else if (status === 'PENDING' && qr.status === 'DISABLED') {
      db.prepare("UPDATE payment_qrs SET status = 'PENDING' WHERE id = ?").run(id);
    } else {
      return res.status(400).json({ error: 'Invalid status transition.' });
    }
    logAudit(req.admin.id, 'QR_STATUS_CHANGED', 'payment_qrs', id, { status: qr.status }, { status });
  }

  broadcastUpdate('QRS_UPDATED', { id });
  res.json({ message: 'QR updated.' });
});

app.get('/api/admin/submissions', requireAdmin, (req, res) => {
  const { status, qr_id, search } = req.query;
  let sql = `
    SELECT s.*, q.qr_name
    FROM payment_submissions s
    JOIN payment_qrs q ON s.qr_id = q.id
    WHERE 1=1
  `;
  const params = [];
  if (status && status !== 'ALL') {
    sql += ' AND s.status = ?';
    params.push(status);
  }
  if (qr_id && qr_id !== 'ALL') {
    sql += ' AND s.qr_id = ?';
    params.push(qr_id);
  }
  if (search) {
    sql += ' AND (s.customer_name LIKE ? OR s.mobile_number LIKE ? OR s.utr_number LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  sql += ' ORDER BY s.submitted_at DESC';

  const submissions = db.prepare(sql).all(...params);
  res.json({ submissions });
});

app.post('/api/admin/submissions/:id/verify', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { action, rejection_reason } = req.body || {};
  if (!['VERIFIED', 'REJECTED'].includes(action)) {
    return res.status(400).json({ error: 'Action must be VERIFIED or REJECTED.' });
  }

  const now = new Date().toISOString();

  try {
    db.exec('BEGIN IMMEDIATE');
    const sub = db.prepare('SELECT * FROM payment_submissions WHERE id = ?').get(id);
    if (!sub) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Submission not found.' });
    }
    if (sub.status !== 'PENDING VERIFICATION') {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: `Submission is already ${sub.status}.` });
    }

    if (action === 'REJECTED') {
      const reason = String(rejection_reason || '').trim();
      if (!reason) {
        db.exec('ROLLBACK');
        return res.status(400).json({ error: 'Rejection reason is required.' });
      }
      db.prepare(
        "UPDATE payment_submissions SET status = 'REJECTED', verified_at = ?, verified_by = ?, rejection_reason = ? WHERE id = ?"
      ).run(now, req.admin.id, reason, id);
      logAudit(req.admin.id, 'SUBMISSION_REJECTED', 'payment_submissions', id, { status: sub.status }, { status: 'REJECTED', reason });
      db.exec('COMMIT');
      broadcastUpdate('SUBMISSION_UPDATED', { id, status: 'REJECTED' });
      return res.json({ message: 'Payment rejected.' });
    }

    const qr = db.prepare('SELECT * FROM payment_qrs WHERE id = ?').get(sub.qr_id);
    if (!qr || qr.status !== 'ACTIVE' || qr.verified_transaction_count >= qr.transaction_limit) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Associated QR is not active or has already reached its limit.' });
    }

    db.prepare(
      "UPDATE payment_submissions SET status = 'VERIFIED', verified_at = ?, verified_by = ? WHERE id = ?"
    ).run(now, req.admin.id, id);

    const newCount = qr.verified_transaction_count + 1;
    let rotated = false;
    let nextQr = null;

    if (newCount >= qr.transaction_limit) {
      db.prepare(
        "UPDATE payment_qrs SET verified_transaction_count = ?, status = 'COMPLETED', completed_at = ? WHERE id = ?"
      ).run(newCount, now, qr.id);
      logAudit(req.admin.id, 'QR_COMPLETED', 'payment_qrs', qr.id, { count: qr.verified_transaction_count }, { count: newCount });

      nextQr = db
        .prepare("SELECT * FROM payment_qrs WHERE status = 'PENDING' ORDER BY display_order ASC, created_at ASC LIMIT 1")
        .get();
      if (nextQr) {
        db.prepare("UPDATE payment_qrs SET status = 'ACTIVE', activated_at = ? WHERE id = ?").run(now, nextQr.id);
        logAudit(req.admin.id, 'QR_AUTO_ACTIVATED', 'payment_qrs', nextQr.id, { status: 'PENDING' }, { status: 'ACTIVE' });
      }
      rotated = true;
    } else {
      db.prepare('UPDATE payment_qrs SET verified_transaction_count = ? WHERE id = ?').run(newCount, qr.id);
    }

    logAudit(req.admin.id, 'SUBMISSION_VERIFIED', 'payment_submissions', id, { status: sub.status }, { status: 'VERIFIED', qrCount: newCount });
    db.exec('COMMIT');

    broadcastUpdate(rotated ? 'QR_ROTATED' : 'SUBMISSION_VERIFIED', { qrId: qr.id, newCount, rotated });
    res.json({
      message: rotated
        ? `Verified! ${qr.qr_name} completed (${newCount}/${qr.transaction_limit}).`
        : `Verified! (${newCount}/${qr.transaction_limit}).`,
      rotated,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
  const logs = db.prepare('SELECT * FROM payment_audit_logs ORDER BY id DESC LIMIT 100').all();
  res.json({ logs });
});

// --- EMAIL OTP (OTP ONLY, RATE LIMITED, HASHED, 5-MIN EXPIRY) ---
const otpInFlight = new Set();
const otpHourlyLimits = new Map(); // email -> { count, resetAt }
const otpIpLimits = new Map(); // ip -> { count, resetAt }

function getHmacSecret() {
  return process.env.JWT_SECRET || process.env.MAILERLITE_API_KEY || 'local-dev-secret-change-in-env';
}

function hashOtp(email, otp) {
  return crypto.createHmac('sha256', getHmacSecret()).update(`${email}:${otp}`).digest('hex');
}

function signEmailVerifiedToken(email) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 30 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', getHmacSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyEmailToken(token, expectedEmail) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', getHmacSecret()).update(payload).digest('base64url');
  if (sig !== expectedSig) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.email === expectedEmail && data.exp > Date.now();
  } catch {
    return false;
  }
}

app.post('/api/otp/send', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  if (otpInFlight.has(cleanEmail)) {
    return res.status(429).json({ error: 'An OTP request is already in progress. Please wait.' });
  }

  const now = Date.now();
  const ipEntry = otpIpLimits.get(req.ip);
  if (ipEntry && ipEntry.resetAt > now && ipEntry.count >= 15) {
    return res.status(429).json({ error: 'Too many OTP requests from this network. Try again later.' });
  }

  const emailEntry = otpHourlyLimits.get(cleanEmail);
  if (emailEntry && emailEntry.resetAt > now && emailEntry.count >= 5) {
    return res.status(429).json({ error: 'Maximum 5 OTP requests per hour reached for this email.' });
  }

  // 60-second resend cooldown
  const latestOtp = db
    .prepare('SELECT created_at FROM email_otps WHERE email = ? ORDER BY created_at DESC LIMIT 1')
    .get(cleanEmail);
  if (latestOtp && now - new Date(latestOtp.created_at).getTime() < 60 * 1000) {
    return res.status(429).json({ error: 'Please wait 60 seconds before requesting another OTP.' });
  }

  otpInFlight.add(cleanEmail);
  try {
    // Invalidate previous unused OTPs
    db.prepare('UPDATE email_otps SET used = 1 WHERE email = ? AND used = 0').run(cleanEmail);

    const otp = String(crypto.randomInt(100000, 999999));
    const otpId = `otp_${crypto.randomUUID()}`;
    const expiresAt = new Date(now + 5 * 60 * 1000).toISOString();

    db.prepare(
      'INSERT INTO email_otps (id, email, otp_hash, expires_at, attempts, used, created_at) VALUES (?, ?, ?, ?, 0, 0, ?)'
    ).run(otpId, cleanEmail, hashOtp(cleanEmail, otp), expiresAt, new Date(now).toISOString());

    let deliveryStatus = 'QUEUED';
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST || 'smtp.gmail.com',
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || process.env.SMTP_USER,
          to: cleanEmail,
          subject: 'Your Email Verification OTP — Nutritionful',
          text: `Your 6-digit verification OTP is: ${otp}\n\nThis OTP expires in 5 minutes. Do not share it with anyone.`,
        });
        deliveryStatus = 'SENT_SMTP';
      } catch {
        deliveryStatus = 'SMTP_ERROR';
      }
    } else {
      deliveryStatus = 'MISSING_SMTP_CREDENTIALS';
    }

    db.prepare('INSERT INTO email_delivery_logs (email, purpose, status, created_at) VALUES (?, ?, ?, ?)').run(
      cleanEmail,
      'OTP',
      deliveryStatus,
      new Date().toISOString()
    );

    otpHourlyLimits.set(cleanEmail, {
      count: emailEntry && emailEntry.resetAt > now ? emailEntry.count + 1 : 1,
      resetAt: emailEntry && emailEntry.resetAt > now ? emailEntry.resetAt : now + 3600 * 1000,
    });
    otpIpLimits.set(req.ip, {
      count: ipEntry && ipEntry.resetAt > now ? ipEntry.count + 1 : 1,
      resetAt: ipEntry && ipEntry.resetAt > now ? ipEntry.resetAt : now + 3600 * 1000,
    });

    res.json({ message: 'OTP sent to your email address. Valid for 5 minutes.' });
  } finally {
    otpInFlight.delete(cleanEmail);
  }
});

app.post('/api/otp/verify', (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();

  if (!/^[0-9]{6}$/.test(otp)) {
    return res.status(400).json({ error: 'Please enter a valid 6-digit OTP.' });
  }

  const record = db
    .prepare('SELECT * FROM email_otps WHERE email = ? AND used = 0 ORDER BY created_at DESC LIMIT 1')
    .get(cleanEmail);

  if (!record || new Date(record.expires_at) < new Date()) {
    return res.status(400).json({ error: 'OTP is invalid or has expired.' });
  }
  if (record.attempts >= 5) {
    db.prepare('UPDATE email_otps SET used = 1 WHERE id = ?').run(record.id);
    return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new OTP.' });
  }

  if (record.otp_hash !== hashOtp(cleanEmail, otp)) {
    db.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?').run(record.id);
    return res.status(400).json({ error: 'Incorrect OTP. Please try again.' });
  }

  db.prepare('UPDATE email_otps SET used = 1 WHERE id = ?').run(record.id);
  const emailVerificationToken = signEmailVerifiedToken(cleanEmail);
  res.json({ verified: true, emailVerificationToken });
});

// --- WORKSHOPS & STUDENT REGISTRATION ---
app.get('/api/workshops', (_req, res) => {
  const workshops = db.prepare('SELECT * FROM workshops WHERE active = 1').all();
  const slots = db.prepare('SELECT * FROM workshop_slots').all();
  res.json({ workshops, slots });
});

app.post('/api/registrations', (req, res) => {
  const {
    full_name,
    email,
    emailVerificationToken,
    mobile_number,
    qualification,
    college,
    workshop_id,
    slot_id,
    additional_info,
  } = req.body || {};

  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!verifyEmailToken(emailVerificationToken, cleanEmail)) {
    return res.status(400).json({ error: 'Please verify your email address with OTP first.' });
  }
  if (!full_name?.trim() || !/^[0-9]{10}$/.test(String(mobile_number || '').trim()) || !qualification?.trim() || !college?.trim()) {
    return res.status(400).json({ error: 'All required registration fields must be valid (10-digit mobile number).' });
  }

  let targetSlotId = slot_id;
  if (!targetSlotId) {
    const defaultSlot = db.prepare('SELECT id FROM workshop_slots WHERE workshop_id = ? AND booked_count < capacity LIMIT 1').get(workshop_id);
    targetSlotId = defaultSlot?.id;
  }
  const slot = db.prepare('SELECT * FROM workshop_slots WHERE id = ? AND workshop_id = ?').get(targetSlotId, workshop_id);
  if (!slot || slot.booked_count >= slot.capacity) {
    return res.status(400).json({ error: 'Selected workshop slot is full or unavailable.' });
  }

  const regId = `REG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO student_registrations (id, full_name, email, email_verified, mobile_number, qualification, college, workshop_id, slot_id, additional_info, status, created_at)
     VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', ?)`
  ).run(regId, full_name.trim(), cleanEmail, mobile_number.trim(), qualification.trim(), college.trim(), workshop_id, targetSlotId, String(additional_info || '').trim(), now);

  db.prepare('INSERT INTO dashboard_notifications (type, message, created_at) VALUES (?, ?, ?)').run(
    'NEW_REGISTRATION',
    `New registration ${regId} by ${full_name.trim()}`,
    now
  );
  broadcastUpdate('NEW_REGISTRATION', { regId });

  res.status(201).json({ registrationId: regId, status: 'PENDING_PAYMENT', feeInr: 50 });
});

// --- RAZORPAY PAYMENT & ATOMIC SLOT BOOKING ---
app.post('/api/razorpay/create-order', async (req, res) => {
  const { registration_id } = req.body || {};
  const reg = db.prepare('SELECT * FROM student_registrations WHERE id = ?').get(registration_id);
  if (!reg) return res.status(404).json({ error: 'Registration not found.' });
  if (reg.status === 'PAID') return res.status(400).json({ error: 'Registration is already paid.' });

  const slot = db.prepare('SELECT * FROM workshop_slots WHERE id = ?').get(reg.slot_id);
  if (!slot || slot.booked_count >= slot.capacity) {
    return res.status(400).json({ error: 'Selected slot is no longer available.' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return res.status(500).json({ error: 'Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in .env.' });
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      amount: 5000,
      currency: 'INR',
      receipt: reg.id,
      notes: { registration_id: reg.id, workshop_id: reg.workshop_id, slot_id: reg.slot_id },
    }),
  });
  const order = await rzpRes.json();
  if (!rzpRes.ok) {
    return res.status(502).json({ error: order.error?.description || 'Failed to create Razorpay order.' });
  }

  db.prepare(
    'INSERT INTO razorpay_payments (id, registration_id, razorpay_order_id, amount_inr, status, created_at) VALUES (?, ?, ?, 50, ?, ?)'
  ).run(`pay_${crypto.randomUUID()}`, reg.id, order.id, 'CREATED', new Date().toISOString());

  res.json({ orderId: order.id, amount: 5000, currency: 'INR', keyId });
});

app.post('/api/razorpay/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) return res.status(500).json({ error: 'Razorpay secret not configured.' });

  const expectedSig = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSig !== razorpay_signature) {
    return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
  }

  const now = new Date().toISOString();
  try {
    db.exec('BEGIN IMMEDIATE');
    const payment = db.prepare('SELECT * FROM razorpay_payments WHERE razorpay_order_id = ?').get(razorpay_order_id);
    if (!payment) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (payment.status === 'CAPTURED') {
      const existingBooking = db.prepare('SELECT id FROM bookings WHERE registration_id = ?').get(payment.registration_id);
      db.exec('COMMIT');
      return res.json({ verified: true, bookingId: existingBooking?.id });
    }

    const reg = db.prepare('SELECT * FROM student_registrations WHERE id = ?').get(payment.registration_id);
    const slot = db.prepare('SELECT * FROM workshop_slots WHERE id = ?').get(reg.slot_id);
    if (!slot || slot.booked_count >= slot.capacity) {
      db.exec('ROLLBACK');
      return res.status(409).json({ error: 'Slot capacity reached.' });
    }

    db.prepare('UPDATE razorpay_payments SET razorpay_payment_id = ?, status = ?, verified_at = ? WHERE id = ?').run(
      razorpay_payment_id,
      'CAPTURED',
      now,
      payment.id
    );
    db.prepare("UPDATE student_registrations SET status = 'PAID' WHERE id = ?").run(reg.id);
    db.prepare('UPDATE workshop_slots SET booked_count = booked_count + 1 WHERE id = ?').run(slot.id);

    const bookingId = `BOOK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    db.prepare(
      "INSERT INTO bookings (id, registration_id, workshop_id, slot_id, status, created_at) VALUES (?, ?, ?, ?, 'CONFIRMED', ?)"
    ).run(bookingId, reg.id, reg.workshop_id, reg.slot_id, now);

    db.prepare('INSERT INTO dashboard_notifications (type, message, created_at) VALUES (?, ?, ?)').run(
      'BOOKING_CONFIRMED',
      `Booking ${bookingId} confirmed for ${reg.full_name} (₹50)`,
      now
    );
    db.exec('COMMIT');
    broadcastUpdate('BOOKING_CONFIRMED', { bookingId, registrationId: reg.id });

    res.json({ verified: true, bookingId });
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/razorpay/webhook', (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sig = req.headers['x-razorpay-signature'];
  if (!secret || !sig) return res.status(400).json({ error: 'Missing webhook secret or signature.' });

  const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');
  if (expected !== sig) return res.status(400).json({ error: 'Invalid webhook signature.' });

  const eventId = req.headers['x-razorpay-event-id'] || req.body?.payload?.payment?.entity?.id;
  if (eventId) {
    const dup = db.prepare('SELECT event_id FROM razorpay_webhook_events WHERE event_id = ?').get(eventId);
    if (dup) return res.json({ status: 'duplicate_ignored' });
    db.prepare('INSERT INTO razorpay_webhook_events (event_id, event_type, processed_at) VALUES (?, ?, ?)').run(
      eventId,
      req.body?.event || 'unknown',
      new Date().toISOString()
    );
  }
  res.json({ status: 'ok' });
});

// --- ADMIN REGISTRATION & SLOT ANALYTICS ---
app.get('/api/admin/registration-overview', requireAdmin, (_req, res) => {
  const regStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalRegistrations,
        SUM(CASE WHEN email_verified = 1 THEN 1 ELSE 0 END) AS verifiedEmails,
        SUM(CASE WHEN status = 'PENDING_PAYMENT' THEN 1 ELSE 0 END) AS pendingPayments,
        SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS successfulPayments
       FROM student_registrations`
    )
    .get();
  const bookingsCount = db.prepare("SELECT COUNT(*) AS c FROM bookings WHERE status = 'CONFIRMED'").get().c;
  const slotsStats = db.prepare('SELECT COALESCE(SUM(capacity - booked_count), 0) AS availableSlots FROM workshop_slots').get();
  const revenue = db.prepare("SELECT COALESCE(SUM(amount_inr), 0) AS totalRevenue FROM razorpay_payments WHERE status = 'CAPTURED'").get();

  res.json({ ...regStats, confirmedBookings: bookingsCount, ...slotsStats, ...revenue });
});

app.get('/api/admin/registrations', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, w.title AS workshop_title, s.slot_label, b.id AS booking_id
       FROM student_registrations r
       JOIN workshops w ON r.workshop_id = w.id
       JOIN workshop_slots s ON r.slot_id = s.id
       LEFT JOIN bookings b ON r.id = b.registration_id
       ORDER BY r.created_at DESC`
    )
    .all();
  res.json({ registrations: rows });
});

app.get('/api/admin/razorpay-payments', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, r.full_name, r.email, r.mobile_number
       FROM razorpay_payments p
       JOIN student_registrations r ON p.registration_id = r.id
       ORDER BY p.created_at DESC`
    )
    .all();
  res.json({ payments: rows });
});

app.get('/api/admin/slots', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, w.title AS workshop_title
       FROM workshop_slots s
       JOIN workshops w ON s.workshop_id = w.id`
    )
    .all();
  res.json({ slots: rows });
});

app.get('/api/admin/notifications', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM dashboard_notifications ORDER BY id DESC LIMIT 30').all();
  res.json({ notifications: rows });
});

server.listen(PORT, () => {
  console.log(`Payment Portal Server running on http://localhost:${PORT}`);
});

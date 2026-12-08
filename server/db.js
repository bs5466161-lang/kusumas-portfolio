import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'payments_v2.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'ADMIN' CHECK(role IN ('OWNER', 'ADMIN')),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'DISABLED')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS payment_qrs (
    id TEXT PRIMARY KEY,
    qr_name TEXT NOT NULL,
    original_image_url TEXT NOT NULL,
    cropped_image_url TEXT NOT NULL,
    original_payment_url TEXT DEFAULT '',
    tracking_url TEXT NOT NULL,
    scan_count INTEGER NOT NULL DEFAULT 0,
    verified_transaction_count INTEGER NOT NULL DEFAULT 0,
    transaction_limit INTEGER NOT NULL DEFAULT 13,
    status TEXT NOT NULL CHECK(status IN ('PENDING', 'ACTIVE', 'COMPLETED', 'DISABLED')),
    display_order INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    activated_at TEXT,
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS qr_scan_events (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES payment_qrs(id) ON DELETE CASCADE,
    scan_session_id TEXT NOT NULL,
    scanned_at TEXT NOT NULL,
    session_metadata TEXT DEFAULT '',
    UNIQUE(qr_id, scan_session_id)
  );

  CREATE TABLE IF NOT EXISTS payment_submissions (
    id TEXT PRIMARY KEY,
    qr_id TEXT NOT NULL REFERENCES payment_qrs(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    mobile_number TEXT NOT NULL,
    email TEXT DEFAULT '',
    amount REAL NOT NULL CHECK(amount > 0),
    utr_number TEXT NOT NULL UNIQUE,
    screenshot_url TEXT NOT NULL,
    scan_session_id TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDING VERIFICATION' CHECK(status IN ('PENDING VERIFICATION', 'VERIFIED', 'REJECTED')),
    submitted_at TEXT NOT NULL,
    verified_at TEXT,
    verified_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
    rejection_reason TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS payment_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    old_value TEXT DEFAULT '',
    new_value TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_qrs_status_order ON payment_qrs(status, display_order);
  CREATE INDEX IF NOT EXISTS idx_scans_qr ON qr_scan_events(qr_id);
  CREATE INDEX IF NOT EXISTS idx_subs_qr_status ON payment_submissions(qr_id, status);
  CREATE INDEX IF NOT EXISTS idx_subs_utr ON payment_submissions(utr_number);

  -- Email OTPs (hashed, 5-min expiry, single-use)
  CREATE TABLE IF NOT EXISTS email_otps (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  -- Workshops & Slots
  CREATE TABLE IF NOT EXISTS workshops (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    fee_inr INTEGER NOT NULL DEFAULT 50,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS workshop_slots (
    id TEXT PRIMARY KEY,
    workshop_id TEXT NOT NULL REFERENCES workshops(id) ON DELETE CASCADE,
    slot_label TEXT NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 30,
    booked_count INTEGER NOT NULL DEFAULT 0
  );

  -- Student Registrations
  CREATE TABLE IF NOT EXISTS student_registrations (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    email_verified INTEGER NOT NULL DEFAULT 0,
    mobile_number TEXT NOT NULL,
    qualification TEXT NOT NULL,
    college TEXT NOT NULL,
    workshop_id TEXT NOT NULL REFERENCES workshops(id),
    slot_id TEXT NOT NULL REFERENCES workshop_slots(id),
    additional_info TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK(status IN ('PENDING_PAYMENT', 'PAID', 'CANCELLED')),
    created_at TEXT NOT NULL
  );

  -- Razorpay Payments & Bookings
  CREATE TABLE IF NOT EXISTS razorpay_payments (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL REFERENCES student_registrations(id),
    razorpay_order_id TEXT NOT NULL UNIQUE,
    razorpay_payment_id TEXT UNIQUE,
    amount_inr INTEGER NOT NULL DEFAULT 50,
    status TEXT NOT NULL DEFAULT 'CREATED' CHECK(status IN ('CREATED', 'CAPTURED', 'FAILED')),
    created_at TEXT NOT NULL,
    verified_at TEXT
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL UNIQUE REFERENCES student_registrations(id),
    workshop_id TEXT NOT NULL REFERENCES workshops(id),
    slot_id TEXT NOT NULL REFERENCES workshop_slots(id),
    status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK(status IN ('CONFIRMED', 'CANCELLED')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS dashboard_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS email_delivery_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'OTP',
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    processed_at TEXT NOT NULL
  );
`);

// Seed default workshops & slots if empty
const wsCount = db.prepare('SELECT COUNT(*) AS count FROM workshops').get().count;
if (wsCount === 0) {
  db.prepare('INSERT INTO workshops (id, title, fee_inr, active) VALUES (?, ?, 50, 1)').run(
    'ws_clinical_nutrition',
    'Clinical Nutrition & Dietary Assessment Workshop'
  );
  db.prepare('INSERT INTO workshops (id, title, fee_inr, active) VALUES (?, ?, 50, 1)').run(
    'ws_public_health',
    'Public Health & Community Nutrition Workshop'
  );
  db.prepare('INSERT INTO workshop_slots (id, workshop_id, slot_label, capacity, booked_count) VALUES (?, ?, ?, 30, 0)').run(
    'slot_cn_morning',
    'ws_clinical_nutrition',
    'Morning Session (10:00 AM – 12:00 PM)'
  );
  db.prepare('INSERT INTO workshop_slots (id, workshop_id, slot_label, capacity, booked_count) VALUES (?, ?, ?, 30, 0)').run(
    'slot_cn_afternoon',
    'ws_clinical_nutrition',
    'Afternoon Session (2:00 PM – 4:00 PM)'
  );
  db.prepare('INSERT INTO workshop_slots (id, workshop_id, slot_label, capacity, booked_count) VALUES (?, ?, ?, 30, 0)').run(
    'slot_ph_morning',
    'ws_public_health',
    'Morning Session (10:00 AM – 12:00 PM)'
  );
}

export default db;

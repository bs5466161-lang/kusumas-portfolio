-- Supabase Migration: Separate Public Payment Portal & Private Admin Management Portal
-- Tables: admin_users, payment_qrs, qr_scan_events, payment_submissions, payment_audit_logs

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. admin_users
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'ADMIN' CHECK (role IN ('OWNER', 'ADMIN')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISABLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. payment_qrs
CREATE TABLE IF NOT EXISTS payment_qrs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_name TEXT NOT NULL,
  original_image_url TEXT NOT NULL,
  cropped_image_url TEXT NOT NULL,
  original_payment_url TEXT DEFAULT '',
  tracking_url TEXT NOT NULL,
  scan_count INTEGER NOT NULL DEFAULT 0,
  verified_transaction_count INTEGER NOT NULL DEFAULT 0,
  transaction_limit INTEGER NOT NULL DEFAULT 13 CHECK (transaction_limit > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'COMPLETED', 'DISABLED')),
  display_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  activated_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- 3. qr_scan_events
CREATE TABLE IF NOT EXISTS qr_scan_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_id UUID NOT NULL REFERENCES payment_qrs(id) ON DELETE CASCADE,
  scan_session_id TEXT NOT NULL,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_metadata JSONB DEFAULT '{}'::jsonb,
  UNIQUE (qr_id, scan_session_id)
);

-- 4. payment_submissions
CREATE TABLE IF NOT EXISTS payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_id UUID NOT NULL REFERENCES payment_qrs(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT DEFAULT '',
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  utr_number TEXT NOT NULL UNIQUE,
  screenshot_url TEXT NOT NULL,
  scan_session_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING VERIFICATION' CHECK (status IN ('PENDING VERIFICATION', 'VERIFIED', 'REJECTED')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  rejection_reason TEXT DEFAULT ''
);

-- 5. payment_audit_logs
CREATE TABLE IF NOT EXISTS payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_payment_qrs_status_order ON payment_qrs(status, display_order);
CREATE INDEX IF NOT EXISTS idx_qr_scan_events_qr_id ON qr_scan_events(qr_id);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_qr_status ON payment_submissions(qr_id, status);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_utr ON payment_submissions(utr_number);
CREATE INDEX IF NOT EXISTS idx_payment_audit_logs_entity ON payment_audit_logs(entity_type, entity_id);

-- Row Level Security (RLS)
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_qrs ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_scan_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public can only read non-disabled, non-completed active QRs (via anon key)
CREATE POLICY "Public read active QR" ON payment_qrs
  FOR SELECT USING (status = 'ACTIVE');

-- Public can insert payment submissions (pending verification only)
CREATE POLICY "Public insert pending submission" ON payment_submissions
  FOR INSERT WITH CHECK (status = 'PENDING VERIFICATION');

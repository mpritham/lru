-- ============================================================
-- Q-Flow: Complete Database Schema
-- Multi-Tenant Queue Management SaaS
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE subscription_status AS ENUM ('free', 'pro', 'past_due', 'banned');
CREATE TYPE qr_status AS ENUM ('unclaimed', 'active', 'disabled');
CREATE TYPE queue_status AS ENUM ('waiting', 'serving', 'completed', 'no_show', 'skipped');
CREATE TYPE user_role AS ENUM ('admin', 'business_owner', 'staff');

-- ============================================================
-- 1. BUSINESSES TABLE
-- ============================================================

CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  owner_email TEXT NOT NULL,
  phone_number_hash TEXT UNIQUE,  -- SHA-256 hash, unique to prevent abuse
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  subscription_status subscription_status NOT NULL DEFAULT 'free',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  total_customers_served INTEGER NOT NULL DEFAULT 0,
  settings JSONB NOT NULL DEFAULT '{
    "logo_url": null,
    "wait_time_buffer_minutes": 5,
    "tv_mode_theme": "dark",
    "tv_mode_show_wait_time": true,
    "auto_no_show_minutes": 15,
    "max_party_size": 20,
    "allow_sms_notifications": false
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_businesses_owner ON businesses(owner_id);
CREATE INDEX idx_businesses_slug ON businesses(slug);
CREATE INDEX idx_businesses_phone_hash ON businesses(phone_number_hash);

-- ============================================================
-- 2. QR INVENTORY TABLE (Physical Asset Tracking)
-- ============================================================

CREATE TABLE qr_inventory (
  short_code TEXT PRIMARY KEY,  -- NanoID 7-char, e.g. "qf-8x2m"
  linked_business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  status qr_status NOT NULL DEFAULT 'unclaimed',
  batch_id TEXT NOT NULL,       -- e.g. "Print_Run_Jan2026"
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_qr_inventory_business ON qr_inventory(linked_business_id);
CREATE INDEX idx_qr_inventory_status ON qr_inventory(status);
CREATE INDEX idx_qr_inventory_batch ON qr_inventory(batch_id);

-- ============================================================
-- 3. QUEUES TABLE
-- ============================================================

CREATE TABLE queues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_token TEXT NOT NULL,          -- Browser fingerprint/cookie
  ticket_number TEXT NOT NULL,           -- e.g. "A-45"
  status queue_status NOT NULL DEFAULT 'waiting',
  party_size INTEGER NOT NULL DEFAULT 1,
  customer_name TEXT,
  customer_phone_hash TEXT,              -- Optional, for SMS updates
  notes TEXT,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  called_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  estimated_wait_minutes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_queues_business ON queues(business_id);
CREATE INDEX idx_queues_status ON queues(business_id, status);
CREATE INDEX idx_queues_customer_token ON queues(customer_token);
CREATE INDEX idx_queues_joined_at ON queues(business_id, joined_at);

-- Prevent duplicate queueing per business per token
CREATE UNIQUE INDEX idx_queues_active_customer
  ON queues(business_id, customer_token)
  WHERE status IN ('waiting', 'serving');

-- ============================================================
-- 4. AUDIT LOGS TABLE
-- ============================================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type TEXT NOT NULL,        -- 'signup', 'login', 'queue_join', 'no_show', 'inventory_assign'
  actor_id UUID REFERENCES auth.users(id),
  business_id UUID REFERENCES businesses(id),
  ip_address INET,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_event ON audit_logs(event_type);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_ip ON audit_logs(ip_address);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

-- ============================================================
-- 5. SHADOW BAN TABLE (Anti-Troll)
-- ============================================================

CREATE TABLE shadow_bans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address INET NOT NULL,
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_shadow_bans_ip ON shadow_bans(ip_address) WHERE expires_at > NOW();

-- ============================================================
-- 6. USER PROFILES (extends auth.users)
-- ============================================================

CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'business_owner',
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Auto-generate ticket numbers per business
CREATE OR REPLACE FUNCTION generate_ticket_number(p_business_id UUID)
RETURNS TEXT AS $$
DECLARE
  prefix CHAR(1);
  seq INTEGER;
BEGIN
  -- Get count of tickets today for this business
  SELECT COUNT(*) + 1 INTO seq
  FROM queues
  WHERE business_id = p_business_id
    AND joined_at >= CURRENT_DATE;

  -- Rotate through A-Z based on hundreds
  prefix := CHR(65 + (seq / 100) % 26);

  RETURN prefix || '-' || LPAD((seq % 100)::TEXT, 2, '0');
END;
$$ LANGUAGE plpgsql;

-- Increment customers served counter
CREATE OR REPLACE FUNCTION increment_customers_served()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    UPDATE businesses
    SET total_customers_served = total_customers_served + 1,
        updated_at = NOW()
    WHERE id = NEW.business_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_increment_served
  AFTER UPDATE ON queues
  FOR EACH ROW
  EXECUTE FUNCTION increment_customers_served();

-- Auto-update updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_businesses_updated
  BEFORE UPDATE ON businesses FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_qr_inventory_updated
  BEFORE UPDATE ON qr_inventory FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_queues_updated
  BEFORE UPDATE ON queues FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Check no-show rate for shadow banning
CREATE OR REPLACE FUNCTION check_no_show_rate(p_ip INET)
RETURNS BOOLEAN AS $$
DECLARE
  no_show_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO no_show_count
  FROM audit_logs
  WHERE ip_address = p_ip
    AND event_type = 'no_show'
    AND created_at >= NOW() - INTERVAL '24 hours';

  IF no_show_count >= 3 THEN
    INSERT INTO shadow_bans (ip_address, reason, expires_at)
    VALUES (p_ip, 'Excessive no-shows (>3 in 24h)', NOW() + INTERVAL '24 hours')
    ON CONFLICT DO NOTHING;
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE shadow_bans ENABLE ROW LEVEL SECURITY;

-- Businesses: owners can read/update their own
CREATE POLICY "business_owner_select" ON businesses
  FOR SELECT USING (owner_id = auth.uid());

CREATE POLICY "business_owner_update" ON businesses
  FOR UPDATE USING (owner_id = auth.uid());

CREATE POLICY "business_owner_insert" ON businesses
  FOR INSERT WITH CHECK (owner_id = auth.uid());

-- Admin can see all businesses (for inventory assignment)
CREATE POLICY "admin_select_businesses" ON businesses
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- QR Inventory: Admin full access, business owners can see their linked stands
CREATE POLICY "admin_qr_full" ON qr_inventory
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "business_qr_select" ON qr_inventory
  FOR SELECT USING (
    linked_business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
  );

-- Queues: business owners manage their queues, customers can read their own entry
CREATE POLICY "business_queue_all" ON queues
  FOR ALL USING (
    business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY "customer_queue_select" ON queues
  FOR SELECT USING (TRUE);  -- Public read for queue status

CREATE POLICY "customer_queue_insert" ON queues
  FOR INSERT WITH CHECK (TRUE);  -- Anyone can join a queue

-- Audit logs: admin only
CREATE POLICY "admin_audit_select" ON audit_logs
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "audit_insert" ON audit_logs
  FOR INSERT WITH CHECK (TRUE);  -- System can always insert

-- User profiles
CREATE POLICY "user_profile_own" ON user_profiles
  FOR ALL USING (id = auth.uid());

CREATE POLICY "admin_profiles_select" ON user_profiles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Shadow bans: admin read, system insert
CREATE POLICY "admin_shadow_bans" ON shadow_bans
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================================
-- SEED: Sample QR Inventory Batch
-- ============================================================

-- This would be run separately to create initial inventory
-- INSERT INTO qr_inventory (short_code, status, batch_id) VALUES
-- ('qf-8x2m', 'unclaimed', 'Print_Run_Jan2026'),
-- ('qf-3k9p', 'unclaimed', 'Print_Run_Jan2026'),
-- ('qf-7w4n', 'unclaimed', 'Print_Run_Jan2026');

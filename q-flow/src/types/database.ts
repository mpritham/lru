// ============================================================
// Q-Flow Database Types (mirrors Supabase schema)
// ============================================================

export type SubscriptionStatus = 'free' | 'pro' | 'past_due' | 'banned';
export type QrStatus = 'unclaimed' | 'active' | 'disabled';
export type QueueStatus = 'waiting' | 'serving' | 'completed' | 'no_show' | 'skipped';
export type UserRole = 'admin' | 'business_owner' | 'staff';

export interface BusinessSettings {
  logo_url: string | null;
  wait_time_buffer_minutes: number;
  tv_mode_theme: 'dark' | 'light';
  tv_mode_show_wait_time: boolean;
  auto_no_show_minutes: number;
  max_party_size: number;
  allow_sms_notifications: boolean;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  owner_email: string;
  phone_number_hash: string | null;
  phone_verified: boolean;
  subscription_status: SubscriptionStatus;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  total_customers_served: number;
  settings: BusinessSettings;
  created_at: string;
  updated_at: string;
}

export interface QrInventory {
  short_code: string;
  linked_business_id: string | null;
  status: QrStatus;
  batch_id: string;
  assigned_by: string | null;
  assigned_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  business?: Business | null;
}

export interface QueueEntry {
  id: string;
  business_id: string;
  customer_token: string;
  ticket_number: string;
  status: QueueStatus;
  party_size: number;
  customer_name: string | null;
  customer_phone_hash: string | null;
  notes: string | null;
  joined_at: string;
  called_at: string | null;
  completed_at: string | null;
  estimated_wait_minutes: number | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  event_type: string;
  actor_id: string | null;
  business_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ShadowBan {
  id: string;
  ip_address: string;
  reason: string;
  expires_at: string;
  created_at: string;
}

export interface UserProfile {
  id: string;
  role: UserRole;
  display_name: string | null;
  created_at: string;
}

// ============================================================
// Supabase Database type helper
// ============================================================

export interface Database {
  public: {
    Tables: {
      businesses: {
        Row: Business;
        Insert: Omit<Business, 'id' | 'created_at' | 'updated_at' | 'total_customers_served'> & {
          id?: string;
          total_customers_served?: number;
        };
        Update: Partial<Omit<Business, 'id' | 'created_at'>>;
      };
      qr_inventory: {
        Row: QrInventory;
        Insert: Omit<QrInventory, 'created_at' | 'updated_at' | 'business'>;
        Update: Partial<Omit<QrInventory, 'short_code' | 'created_at' | 'business'>>;
      };
      queues: {
        Row: QueueEntry;
        Insert: Omit<QueueEntry, 'id' | 'created_at' | 'updated_at'> & { id?: string };
        Update: Partial<Omit<QueueEntry, 'id' | 'created_at'>>;
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Omit<AuditLog, 'id' | 'created_at'> & { id?: string };
        Update: never;
      };
      shadow_bans: {
        Row: ShadowBan;
        Insert: Omit<ShadowBan, 'id' | 'created_at'> & { id?: string };
        Update: Partial<Omit<ShadowBan, 'id' | 'created_at'>>;
      };
      user_profiles: {
        Row: UserProfile;
        Insert: UserProfile;
        Update: Partial<Omit<UserProfile, 'id' | 'created_at'>>;
      };
    };
  };
}

// ============================================================
// Q-Flow Constants
// ============================================================

export const FREE_TIER_LIMIT = 50; // Max customers served on free plan

export const STRIPE_PRO_PRICE = 4900; // $49.00 in cents

export const NO_SHOW_SHADOW_BAN_THRESHOLD = 3; // No-shows in 24h before shadow ban

export const SHADOW_BAN_DURATION_HOURS = 24;

export const MAX_SIGNUP_ATTEMPTS_PER_IP = 5; // Per hour

export const OTP_CODE_LENGTH = 6;

export const OTP_EXPIRY_MINUTES = 10;

export const NANOID_LENGTH = 7; // For QR short codes

export const QR_CODE_PREFIX = 'qf-';

export const TICKET_PREFIXES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const ADMIN_USER_IDS = (process.env.ADMIN_USER_IDS || '').split(',').filter(Boolean);

export function isAdmin(userId: string): boolean {
  return ADMIN_USER_IDS.includes(userId);
}

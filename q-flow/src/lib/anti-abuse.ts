// ============================================================
// Anti-Abuse Utilities
// ============================================================

// Known disposable email domains (expandable list)
const DISPOSABLE_DOMAINS = new Set([
  'tempmail.com', 'throwaway.email', 'guerrillamail.com', 'mailinator.com',
  'yopmail.com', 'temp-mail.org', 'fakeinbox.com', 'sharklasers.com',
  'guerrillamailblock.com', 'grr.la', 'dispostable.com', 'trashmail.com',
  'maildrop.cc', 'getnada.com', 'tempail.com', 'mohmal.com',
  'burnermail.io', 'minutemail.com', 'tempr.email', '10minutemail.com',
  'harakirimail.com', 'trashmail.net', 'trash-mail.com', 'spamgourmet.com',
]);

/**
 * Normalize email to prevent +alias abuse.
 * Strips everything after + before @, lowercases, trims.
 * For Gmail: also strips dots from local part.
 */
export function normalizeEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const [localRaw, domain] = trimmed.split('@');
  if (!localRaw || !domain) return trimmed;

  // Strip +alias
  const local = localRaw.split('+')[0];

  // Gmail dot trick: remove dots from local part
  const gmailDomains = ['gmail.com', 'googlemail.com'];
  const normalizedLocal = gmailDomains.includes(domain)
    ? local.replace(/\./g, '')
    : local;

  return `${normalizedLocal}@${domain}`;
}

/**
 * Check if email uses a disposable domain.
 */
export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1];
  return domain ? DISPOSABLE_DOMAINS.has(domain) : false;
}

/**
 * Hash a phone number for storage (SHA-256).
 * We never store raw phone numbers.
 */
export async function hashPhone(phone: string): Promise<string> {
  const normalized = phone.replace(/\D/g, '');
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a slugified version of a business name.
 */
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Check if an IP is shadow-banned.
 * Called from API routes.
 */
export function getClientIp(headersList: Headers): string {
  return (
    headersList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headersList.get('x-real-ip') ||
    '0.0.0.0'
  );
}

/**
 * Validate party size.
 */
export function validatePartySize(size: number, max: number = 20): boolean {
  return Number.isInteger(size) && size >= 1 && size <= max;
}

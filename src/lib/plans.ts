export const FREE_LIMITS = {
  maxClients: 1,
  maxShiftsPerMonth: 10,
  maxStandupEmailsPerMonth: 0, // Auto-Email Standup is Pro-only
  maxInvoicesPerMonth: 2,
  historyDays: 14,
} as const;

export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "10minutemail.com",
  "tempmail.com",
  "temp-mail.org",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "dispostable.com",
  "getnada.com",
  "fakeinbox.com",
  "maildrop.cc",
  "throwawaymail.com",
  "mintemail.com",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return false;
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

export function getStartOfCurrentMonthISO(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0)).toISOString();
}

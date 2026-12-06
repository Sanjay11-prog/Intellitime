// Small, dependency-free validators. Kept separate so they can be unit tested on their own.

// True only for a real calendar date written as YYYY-MM-DD ("2026-02-31" and "2026-13-01" are rejected).
export function isRealDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// True when a SQLite error is "this value already exists" (e.g. two sign-ups with the same email at once).
export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Error && /UNIQUE constraint failed/i.test(e.message);
}

// A well-formed bcrypt hash of nothing in particular. Logging in with an unknown email compares against
// this so the response takes as long as a real wrong-password attempt (hides which emails have accounts).
export const DUMMY_BCRYPT_HASH = "$2a$10$abcdefghijklmnopqrstuu0123456789ABCDEFGHIJKLMNOPQRSTU";

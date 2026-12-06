// Decides which signing secret the app uses for login sessions. No imports, so it is easy to test.

const DEV_FALLBACK = "dev-only-secret-change-me-dev-only-secret";
export const MIN_SECRET_LENGTH = 32;

// Why a secret is unsafe, or null if it looks fine.
export function weakSecretReason(s: string): string | null {
  if (s.length < MIN_SECRET_LENGTH) return `it is shorter than ${MIN_SECRET_LENGTH} characters`;
  if (/change-?me|example|placeholder|secret-here/i.test(s)) return "it still looks like the placeholder from .env.example";
  return null;
}

// Production: a missing or weak secret is a hard error (never run real logins on a guessable key).
// Development: a missing secret uses a built-in key; a weak one is allowed but returns a warning.
export function resolveSecret(raw: string | undefined, nodeEnv: string | undefined): { secret: string; warning?: string } {
  const isProd = nodeEnv === "production";
  if (!raw) {
    if (isProd) throw new Error("AUTH_SECRET is not set. Set a long random value in the server's environment.");
    return { secret: DEV_FALLBACK, warning: "AUTH_SECRET is not set; using a built-in development key." };
  }
  const weak = weakSecretReason(raw);
  if (weak) {
    if (isProd) throw new Error(`AUTH_SECRET is not safe to use: ${weak}. Generate a new one (see README).`);
    return { secret: raw, warning: `AUTH_SECRET is weak: ${weak}. Fine for local testing, but it must be replaced before deployment.` };
  }
  return { secret: raw };
}

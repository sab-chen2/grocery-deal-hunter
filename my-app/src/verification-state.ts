import { loginSchema } from './lib/validation/login.ts';

const key = 'grocery-deal-hunter:pending-verification:v1';
type PendingVerification = { email: string; resendAt: number };
let memory: PendingVerification | null = null;

export function normalizeVerificationEmail(email: string): string | null {
  const result = loginSchema.shape.email.safeParse(email);
  return result.success ? result.data : null;
}

export function rememberVerificationEmail(email: string, seconds = 0): PendingVerification | null {
  const normalized = normalizeVerificationEmail(email);
  if (!normalized || typeof window === 'undefined') return null;
  memory = { email: normalized, resendAt: Date.now() + Math.max(0, Math.min(seconds, 3600)) * 1000 };
  try { window.sessionStorage.setItem(key, JSON.stringify(memory)); } catch { /* In-memory state survives client navigation. */ }
  return memory;
}

export function readPendingVerification(): PendingVerification | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(key) ?? 'null');
    const email = stored && typeof stored.email === 'string' ? normalizeVerificationEmail(stored.email) : null;
    if (email && Number.isFinite(stored.resendAt) && stored.resendAt >= 0 && stored.resendAt <= Date.now() + 3600_000) {
      memory = { email, resendAt: stored.resendAt };
    }
  } catch { /* Invalid/unavailable storage falls back to this tab's memory. */ }
  return memory;
}

export function clearPendingVerification() {
  memory = null;
  if (typeof window !== 'undefined') {
    try { window.sessionStorage.removeItem(key); } catch { /* No persistent state to clear. */ }
  }
}

import { normalizeVerificationEmail } from './verification-state.ts';

const key = 'grocery-deal-hunter:password-recovery:v1';
type RecoveryState = { email: string; resendAt: number };
let memory: RecoveryState | null = null;
export function rememberRecovery(email: string, seconds: number) {
  const normalized = normalizeVerificationEmail(email);
  if (!normalized) return null;
  memory = { email: normalized, resendAt: Date.now() + Math.max(0, Math.min(seconds, 3600)) * 1000 };
  try { window.sessionStorage.setItem(key, JSON.stringify(memory)); } catch { /* Tab-memory fallback. */ }
  return memory;
}
export function readRecovery(): RecoveryState | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key) ?? 'null');
    const email = typeof value?.email === 'string' ? normalizeVerificationEmail(value.email) : null;
    if (email && Number.isFinite(value.resendAt) && value.resendAt >= 0 && value.resendAt <= Date.now() + 3600_000) {
      memory = { email, resendAt: value.resendAt };
    }
  } catch { /* Unavailable/corrupt storage never blocks recovery. */ }
  return memory;
}
export function clearRecovery() {
  memory = null;
  try { window.sessionStorage.removeItem(key); } catch { /* Storage may be blocked. */ }
}

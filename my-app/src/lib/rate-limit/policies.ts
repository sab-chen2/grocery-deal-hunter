export const RATE_LIMIT_POLICIES = {
  'reset-request-client': { maxAttempts: 5, windowMs: 15 * 60 * 1000 },
  'reset-request-email': { maxAttempts: 3, windowMs: 60 * 60 * 1000 },
  'reset-request-cooldown': { maxAttempts: 1, windowMs: 60 * 1000 },
  'reset-confirm': { maxAttempts: 5, windowMs: 15 * 60 * 1000 },
  'resend-client': { maxAttempts: 5, windowMs: 15 * 60 * 1000 },
  'resend-email': { maxAttempts: 3, windowMs: 60 * 60 * 1000 },
  'verification-cooldown': { maxAttempts: 1, windowMs: 60 * 1000 },
  verify: { maxAttempts: 20, windowMs: 15 * 60 * 1000 },
  login: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },

  register: {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000, // 1 hour
  },
} as const;

export type RateLimitPolicy = keyof typeof RATE_LIMIT_POLICIES;

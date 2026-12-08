import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { after, NextRequest } from 'next/server';
import * as verifyRoute from './verify-email/route';
import { POST as resend } from './resend-verification/route';
import { consumeVerificationToken } from '@/src/lib/auth/email-verification';
import { resendVerificationEmail } from '@/src/lib/auth/verification-email';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';

vi.mock('next/server', async importOriginal => ({ ...await importOriginal<typeof import('next/server')>(), after: vi.fn() }));
vi.mock('@/src/lib/auth/email-verification', async importOriginal => ({
  ...await importOriginal<typeof import('@/src/lib/auth/email-verification')>(), consumeVerificationToken: vi.fn(),
}));
vi.mock('@/src/lib/auth/verification-email', () => ({ getVerificationOrigin: vi.fn(), resendVerificationEmail: vi.fn() }));
vi.mock('@/src/lib/rate-limit/check-rate-limit', () => ({ checkRateLimit: vi.fn() }));
vi.mock('@/src/lib/rate-limit/client-identifier', () => ({ getClientIdentifier: () => 'fixture-client' }));
const request = (body: unknown, origin = 'http://localhost:3000') => new NextRequest('http://localhost:3000/api/auth/verify-email', {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
beforeEach(() => {
  vi.resetAllMocks(); vi.stubEnv('APP_ORIGIN', 'http://localhost:3000');
  vi.mocked(checkRateLimit).mockResolvedValue({ allowed: true, remaining: 2, retryAfterSeconds: 0 });
});
afterEach(() => vi.unstubAllEnvs());

it('does not export a GET that a link scanner could consume', () => { expect('GET' in verifyRoute).toBe(false); });
it.each([verifyRoute.POST, resend])('rejects cross-origin requests before doing any work', async post => {
  expect((await post(request({ token: 'A'.repeat(43), email: 'test@example.invalid' }, 'https://attacker.invalid'))).status).toBe(403);
  expect(checkRateLimit).not.toHaveBeenCalled(); expect(after).not.toHaveBeenCalled();
  expect(consumeVerificationToken).not.toHaveBeenCalled();
});
it('verifies a valid token without logging in or returning a token', async () => {
  vi.mocked(consumeVerificationToken).mockResolvedValue(true);
  const response = await verifyRoute.POST(request({ token: 'A'.repeat(43) }));
  expect(response.status).toBe(200); expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toEqual({ message: 'Email verified. You may now sign in.' });
});
it.each(['invalid', 'expired', 'reused', 'superseded'])('returns the same failure for %s tokens', async () => {
  vi.mocked(consumeVerificationToken).mockResolvedValue(false);
  const response = await verifyRoute.POST(request({ token: 'A'.repeat(43) }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: 'Verification link is invalid or expired.' });
});
it('rejects malformed tokens before repository access', async () => {
  expect((await verifyRoute.POST(request({ token: 'bad' }))).status).toBe(400);
  expect(consumeVerificationToken).not.toHaveBeenCalled();
});
it('fails safely on database errors', async () => {
  vi.mocked(consumeVerificationToken).mockRejectedValue(new Error('private database details'));
  const response = await verifyRoute.POST(request({ token: 'A'.repeat(43) }));
  expect(response.status).toBe(503); expect(JSON.stringify(await response.json())).not.toContain('private');
});
it('returns generic resend acceptance and delays account-dependent work', async () => {
  const response = await resend(request({ email: '  TEST@example.invalid  ' }));
  expect(response.status).toBe(202); expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toEqual({ message: 'If eligible, a verification email has been requested.', retryAfterSeconds: 60 });
  expect(resendVerificationEmail).not.toHaveBeenCalled();
  expect(vi.mocked(checkRateLimit).mock.calls).toEqual([
    ['resend-client', 'fixture-client'], ['resend-email', 'email:test@example.invalid'],
    ['verification-cooldown', 'email:test@example.invalid'],
  ]);
  const callback = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
  await callback(); expect(resendVerificationEmail).toHaveBeenCalledWith('test@example.invalid');
});
it.each([1, 2, 3])('enforces resend limit %s before lookup/delivery', async position => {
  for (let i = 1; i < position; i++) vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
  vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: false, remaining: 0, retryAfterSeconds: 60 });
  const response = await resend(request({ email: 'test@example.invalid' }));
  expect(response.status).toBe(429); expect(response.headers.get('Retry-After')).toBe('60');
  expect(after).not.toHaveBeenCalled(); expect(resendVerificationEmail).not.toHaveBeenCalled();
});
it('rate limits verification without consuming', async () => {
  vi.mocked(checkRateLimit).mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 10 });
  expect((await verifyRoute.POST(request({ token: 'A'.repeat(43) }))).status).toBe(429);
  expect(consumeVerificationToken).not.toHaveBeenCalled();
});
it('rejects invalid resend input and handles failed counters without revealing account existence', async () => {
  expect((await resend(request({ email: 'bad' }))).status).toBe(400);
  vi.mocked(checkRateLimit).mockRejectedValue(new Error('private counter failure'));
  expect((await resend(request({ email: 'test@example.invalid' }))).status).toBe(503);
  expect(after).not.toHaveBeenCalled();
});

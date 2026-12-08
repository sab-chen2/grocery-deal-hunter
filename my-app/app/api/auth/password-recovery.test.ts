import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { after, NextRequest } from 'next/server';
import * as forgotRoute from './forgot-password/route';
import * as resetRoute from './reset-password/route';
import { requestPasswordReset } from '@/src/lib/auth/password-reset-email';
import { resetPassword } from '@/src/lib/auth/password-reset';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';
vi.mock('next/server', async original => ({ ...await original<typeof import('next/server')>(), after: vi.fn() }));
vi.mock('@/src/lib/auth/password-reset-email', () => ({ requestPasswordReset: vi.fn() }));
vi.mock('@/src/lib/auth/password-reset', () => ({ resetPassword: vi.fn() }));
vi.mock('@/src/lib/rate-limit/check-rate-limit', () => ({ checkRateLimit: vi.fn() }));
vi.mock('@/src/lib/rate-limit/client-identifier', () => ({ getClientIdentifier: () => 'fixture-client' }));
const body = { token: 'A'.repeat(43), password: 'NewPassword123!', confirmPassword: 'NewPassword123!' };
const request = (input: unknown, origin = 'http://localhost:3000') => new NextRequest('http://localhost:3000/api/auth/reset-password', {
  method: 'POST', headers: { Origin: origin }, body: JSON.stringify(input),
});
beforeEach(() => {
  vi.resetAllMocks(); vi.stubEnv('NODE_ENV', 'test'); vi.stubEnv('APP_ORIGIN', 'http://localhost:3000');
  vi.mocked(checkRateLimit).mockResolvedValue({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
});
afterEach(() => vi.unstubAllEnvs());
it('exports no GET handler capable of issuing or consuming a reset', () => {
  expect('GET' in forgotRoute).toBe(false); expect('GET' in resetRoute).toBe(false);
});
it.each([forgotRoute.POST, resetRoute.POST])('rejects foreign origins before work', async post => {
  expect((await post(request(body, 'https://attacker.invalid'))).status).toBe(403);
  expect(checkRateLimit).not.toHaveBeenCalled(); expect(after).not.toHaveBeenCalled(); expect(resetPassword).not.toHaveBeenCalled();
});
it.each(['unknown@example.invalid', 'verified@example.invalid', 'unverified@example.invalid', 'passwordless@example.invalid'])('gives the same response before account-dependent work (%s)', async email => {
  const response = await forgotRoute.POST(request({ email }));
  expect(response.status).toBe(202); expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toEqual({ message: 'If we can reset your password, we will email you a link.', retryAfterSeconds: 60 });
  expect(requestPasswordReset).not.toHaveBeenCalled();
  await (vi.mocked(after).mock.calls[0][0] as () => Promise<void>)();
  expect(requestPasswordReset).toHaveBeenCalledWith(email);
});
it('normalizes email and applies all request counters before lookup', async () => {
  await forgotRoute.POST(request({ email: '  TEST@example.invalid  ' }));
  expect(vi.mocked(checkRateLimit).mock.calls).toEqual([
    ['reset-request-client', 'fixture-client'], ['reset-request-email', 'email:test@example.invalid'], ['reset-request-cooldown', 'email:test@example.invalid'],
  ]);
});
it.each([1, 2, 3])('enforces request counter %s before scheduling work', async position => {
  for (let i = 1; i < position; i++) vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: true, remaining: 1, retryAfterSeconds: 0 });
  vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: false, remaining: 0, retryAfterSeconds: 120 });
  const response = await forgotRoute.POST(request({ email: 'fixture@example.invalid' }));
  expect(response.status).toBe(429); expect(response.headers.get('Retry-After')).toBe('120');
  expect(after).not.toHaveBeenCalled();
});
it('validates password confirmation and token before reset', async () => {
  for (const input of [{ ...body, token: 'bad' }, { ...body, password: 'short' }, { ...body, confirmPassword: 'different' }]) {
    expect((await resetRoute.POST(request(input))).status).toBe(400);
  }
  expect(resetPassword).not.toHaveBeenCalled();
});
it('requires attempt allowance before reset/hash work', async () => {
  vi.mocked(checkRateLimit).mockResolvedValueOnce({ allowed: false, remaining: 0, retryAfterSeconds: 90 });
  const response = await resetRoute.POST(request(body));
  expect(response.status).toBe(429); expect(response.headers.get('Retry-After')).toBe('90');
  expect(resetPassword).not.toHaveBeenCalled();
});
it('confirms only committed resets without returning credentials or setting a session', async () => {
  vi.mocked(resetPassword).mockResolvedValue(true);
  const response = await resetRoute.POST(request(body));
  expect(response.status).toBe(200); expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  const content = await response.text(); expect(content.includes(body.token)).toBe(false); expect(content.includes(body.password)).toBe(false);
});
it.each(['invalid', 'expired', 'replaced', 'reused'])('gives uniform invalid-link result for %s', async () => {
  vi.mocked(resetPassword).mockResolvedValue(false);
  const response = await resetRoute.POST(request(body)); expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: 'This link is invalid or expired. Request a new one.' });
});
it.each([forgotRoute.POST, resetRoute.POST])('sanitizes infrastructure failures', async post => {
  vi.mocked(checkRateLimit).mockRejectedValueOnce(new Error('private credentials'));
  const response = await post(request({ ...body, email: 'fixture@example.invalid' }));
  expect(response.status).toBe(503); expect((await response.text()).includes('private')).toBe(false);
});

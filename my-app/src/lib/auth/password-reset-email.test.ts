import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildPasswordResetUrl, requestPasswordReset } from './password-reset-email';
import { preparePasswordReset } from './password-reset';
import { sendEmail } from '../email/send-email';
vi.mock('../email/send-email', () => ({ sendEmail: vi.fn() }));
vi.mock('./password-reset', () => ({ preparePasswordReset: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv('APP_ORIGIN', 'https://groceries.example'); vi.stubEnv('NODE_ENV', 'production'); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it('uses only trusted origin and fragment URL, without token query/path', async () => {
  const token = 'A'.repeat(43), url = new URL(buildPasswordResetUrl(token));
  expect(url.origin).toBe('https://groceries.example'); expect(url.pathname).toBe('/reset-password');
  expect(url.search).toBe(''); expect(url.hash).toBe(`#token=${token}`);
  vi.mocked(preparePasswordReset).mockResolvedValue({ email: 'fixture@example.invalid', token });
  await requestPasswordReset('fixture@example.invalid');
  expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ plainText: expect.stringContaining(url.toString()), html: expect.stringContaining('30 minutes') }));
});
it('does not email unknown or passwordless accounts', async () => {
  vi.mocked(preparePasswordReset).mockResolvedValue(null); await requestPasswordReset('fixture@example.invalid');
  expect(sendEmail).not.toHaveBeenCalled();
});
it.each(['provider', 'preparation', 'origin'])('sanitizes %s failures and allows another request', async stage => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(preparePasswordReset).mockResolvedValue({ email: 'fixture@example.invalid', token: 'A'.repeat(43) });
  if (stage === 'provider') vi.mocked(sendEmail).mockRejectedValueOnce(new Error('private'));
  if (stage === 'preparation') vi.mocked(preparePasswordReset).mockRejectedValueOnce(new Error('private'));
  if (stage === 'origin') vi.stubEnv('APP_ORIGIN', 'https://groceries.example/path');
  await expect(requestPasswordReset('fixture@example.invalid')).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledExactlyOnceWith('[auth] Password reset email request failed; another request is available.');
  vi.stubEnv('APP_ORIGIN', 'https://groceries.example');
  await requestPasswordReset('fixture@example.invalid');
  expect(sendEmail).toHaveBeenCalled();
});

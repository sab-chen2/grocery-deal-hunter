import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildVerificationUrl, deliverVerificationEmail, resendVerificationEmail } from './verification-email';
import { sendEmail } from '../email/send-email';
import { prepareVerificationEmail } from './email-verification';

vi.mock('../email/send-email', () => ({ sendEmail: vi.fn() }));
vi.mock('./email-verification', () => ({ prepareVerificationEmail: vi.fn() }));
const verification = { email: 'fixture@example.invalid', token: 'A'.repeat(43) };
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv('APP_ORIGIN', 'https://groceries.example'); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it('sends the fragment link in both formats without exposing it in HTTP query/path', async () => {
  await deliverVerificationEmail(verification);
  const url = new URL(buildVerificationUrl(verification.token));
  expect(url.origin).toBe('https://groceries.example');
  expect(url.pathname).toBe('/verify-email'); expect(url.search).toBe('');
  expect(url.hash).toBe(`#token=${verification.token}`);
  expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ recipient: verification.email,
    plainText: expect.stringContaining('expires in 30 minutes'), html: expect.stringContaining(url.toString()) }));
});
it.each(['', 'https://groceries.example/path', 'https://user:password@groceries.example', 'http://groceries.example'])('rejects unsafe origin %s without sending', async origin => {
  vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('APP_ORIGIN', origin);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await deliverVerificationEmail(verification);
  expect(sendEmail).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledExactlyOnceWith('[auth] Verification email delivery failed; resend is available.');
});
it('handles provider failure safely, then allows recovery by resend', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(sendEmail).mockRejectedValueOnce(new Error('private token and credentials'));
  await expect(deliverVerificationEmail(verification)).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledExactlyOnceWith('[auth] Verification email delivery failed; resend is available.');
  vi.mocked(prepareVerificationEmail).mockResolvedValue({ ...verification, token: 'B'.repeat(43) });
  await resendVerificationEmail(verification.email);
  expect(sendEmail).toHaveBeenCalledTimes(2);
});
it('does not send for unknown/already verified accounts', async () => {
  vi.mocked(prepareVerificationEmail).mockResolvedValue(null);
  await resendVerificationEmail(verification.email);
  expect(sendEmail).not.toHaveBeenCalled();
});
it('catches preparation errors without exposing raw database errors', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(prepareVerificationEmail).mockRejectedValue(new Error('private database url'));
  await expect(resendVerificationEmail(verification.email)).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledExactlyOnceWith('[auth] Verification email preparation failed; resend is available.');
});

import 'server-only';
import { sendEmail } from '../email/send-email';
import { prepareVerificationEmail, type VerificationEmail } from './email-verification';

export function getVerificationOrigin(): string {
  try {
    const configured = process.env.APP_ORIGIN;
    const url = new URL(configured ?? '');
    const localHttp = process.env.NODE_ENV !== 'production' && url.protocol === 'http:'
      && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (configured !== url.origin || (url.protocol !== 'https:' && !localHttp)) throw new Error();
    return url.origin;
  } catch { throw new Error('Verification origin is not configured securely.'); }
}

export function buildVerificationUrl(token: string) {
  const url = new URL('/verify-email', getVerificationOrigin());
  // Fragments never enter HTTP request URLs or Referer headers. GET does not verify.
  url.hash = new URLSearchParams({ token }).toString();
  return url.toString();
}

export async function deliverVerificationEmail(verification: VerificationEmail | null): Promise<void> {
  if (!verification) return;
  try {
    const link = buildVerificationUrl(verification.token);
    await sendEmail({ recipient: verification.email, subject: 'Verify your GroceryHunter email',
      plainText: `Verify your email address: ${link}\nThis link expires in 30 minutes. Open it and confirm verification. If you did not request this, ignore this email.`,
      html: `<p>Verify your GroceryHunter email address.</p><p><a href="${link}">Verify email</a></p><p>This link expires in 30 minutes. Open it and confirm verification. If you did not request this, ignore this email.</p>`,
    });
  } catch {
    // No error object: it can contain message bodies, addresses or token-bearing URLs.
    console.warn('[auth] Verification email delivery failed; resend is available.');
  }
}

export async function resendVerificationEmail(email: string): Promise<void> {
  try { await deliverVerificationEmail(await prepareVerificationEmail(email)); }
  catch { console.warn('[auth] Verification email preparation failed; resend is available.'); }
}

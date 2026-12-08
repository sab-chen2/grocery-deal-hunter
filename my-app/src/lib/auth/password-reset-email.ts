import 'server-only';
import { sendEmail } from '../email/send-email';
import { getVerificationOrigin } from './verification-email';
import { preparePasswordReset } from './password-reset';

export function buildPasswordResetUrl(token: string) {
  const url = new URL('/reset-password', getVerificationOrigin());
  url.hash = new URLSearchParams({ token }).toString();
  return url.toString();
}

export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const reset = await preparePasswordReset(email);
    if (!reset) return;
    const link = buildPasswordResetUrl(reset.token);
    await sendEmail({ recipient: reset.email, subject: 'Reset your GroceryHunter password',
      plainText: `Choose a new password: ${link}\nThis link expires in 30 minutes. If you did not request this, ignore this email. Your password has not changed.`,
      html: `<p><a href="${link}">Choose a new password</a></p><p>This link expires in 30 minutes. If you did not request this, ignore this email. Your password has not changed.</p>`,
    });
  } catch {
    // Provider/database errors can contain credentials or token-bearing URLs.
    console.warn('[auth] Password reset email request failed; another request is available.');
  }
}

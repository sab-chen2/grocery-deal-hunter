import { NextRequest, NextResponse } from 'next/server';
import { validateOrigin } from '@/src/lib/security/validate-origin';
import { getClientIdentifier } from '@/src/lib/rate-limit/client-identifier';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';
import { resetPasswordSchema } from '@/src/lib/validation/password-reset';
import { resetPassword } from '@/src/lib/auth/password-reset';

const headers = { 'Cache-Control': 'no-store' };
export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return NextResponse.json({ error: 'Forbidden origin' }, { status: 403, headers });
  let input;
  try { input = resetPasswordSchema.safeParse(await request.json()); }
  catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400, headers }); }
  if (!input.success) return NextResponse.json({ error: 'Check your reset link and use matching passwords between 12 and 128 characters.' }, { status: 400, headers });
  try {
    const limit = await checkRateLimit('reset-confirm', getClientIdentifier(request));
    if (!limit.allowed) return NextResponse.json({ error: 'Please wait before trying again.' },
      { status: 429, headers: { ...headers, 'Retry-After': String(limit.retryAfterSeconds) } });
    if (!await resetPassword(input.data.token, input.data.password)) return NextResponse.json(
      { error: 'This link is invalid or expired. Request a new one.' }, { status: 400, headers });
    return NextResponse.json({ message: 'Password changed. Sign in with your new password.' }, { status: 200, headers });
  } catch { return NextResponse.json({ error: 'Unable to change your password. Please try again later.' }, { status: 503, headers }); }
}

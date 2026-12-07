import { after, NextRequest, NextResponse } from 'next/server';
import { loginSchema } from '@/src/lib/validation/login';
import { validateOrigin } from '@/src/lib/security/validate-origin';
import { getClientIdentifier } from '@/src/lib/rate-limit/client-identifier';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';
import { getVerificationOrigin, resendVerificationEmail } from '@/src/lib/auth/verification-email';

export const maxDuration = 90;
const headers = { 'Cache-Control': 'no-store' };
const schema = loginSchema.pick({ email: true });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return NextResponse.json({ error: 'Forbidden origin' }, { status: 403, headers });
  let input;
  try { input = schema.safeParse(await request.json()); }
  catch { return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400, headers }); }
  if (!input.success) return NextResponse.json({ error: 'Invalid email address' }, { status: 400, headers });
  try {
    getVerificationOrigin();
    // Apply identical limits before account lookup, including unknown/verified addresses.
    for (const [policy, key] of [
      ['resend-client', getClientIdentifier(request)],
      ['resend-email', `email:${input.data.email}`],
      ['verification-cooldown', `email:${input.data.email}`],
    ] as const) {
      const limit = await checkRateLimit(policy, key);
      if (!limit.allowed) return NextResponse.json({ error: 'Too many verification requests. Please try again later.' },
        { status: 429, headers: { ...headers, 'Retry-After': String(limit.retryAfterSeconds) } });
    }
    const email = input.data.email;
    // All account-dependent work runs after the same generic response.
    after(() => resendVerificationEmail(email));
    return NextResponse.json({ message: 'If eligible, a verification email has been requested.', retryAfterSeconds: 60 },
      { status: 202, headers });
  } catch {
    return NextResponse.json({ error: 'Verification requests are temporarily unavailable.' }, { status: 503, headers });
  }
}

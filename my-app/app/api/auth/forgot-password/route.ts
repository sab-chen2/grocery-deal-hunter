import { after, NextRequest, NextResponse } from 'next/server';
import { loginSchema } from '@/src/lib/validation/login';
import { validateOrigin } from '@/src/lib/security/validate-origin';
import { getClientIdentifier } from '@/src/lib/rate-limit/client-identifier';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';
import { getVerificationOrigin } from '@/src/lib/auth/verification-email';
import { requestPasswordReset } from '@/src/lib/auth/password-reset-email';

export const maxDuration = 90;
const headers = { 'Cache-Control': 'no-store' };
const schema = loginSchema.pick({ email: true });

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return NextResponse.json({ error: 'Forbidden origin' }, { status: 403, headers });
  let input;
  try { input = schema.safeParse(await request.json()); }
  catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400, headers }); }
  if (!input.success) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400, headers });
  try {
    getVerificationOrigin();
    for (const [policy, key] of [
      ['reset-request-client', getClientIdentifier(request)],
      ['reset-request-email', `email:${input.data.email}`],
      ['reset-request-cooldown', `email:${input.data.email}`],
    ] as const) {
      const limit = await checkRateLimit(policy, key);
      if (!limit.allowed) return NextResponse.json({ error: 'Please wait before trying again.' },
        { status: 429, headers: { ...headers, 'Retry-After': String(limit.retryAfterSeconds) } });
    }
    const email = input.data.email;
    // Account-dependent work and provider latency stay outside the generic response.
    after(() => requestPasswordReset(email));
    return NextResponse.json({ message: 'If we can reset your password, we will email you a link.', retryAfterSeconds: 60 },
      { status: 202, headers });
  } catch { return NextResponse.json({ error: 'Please try again later.' }, { status: 503, headers }); }
}

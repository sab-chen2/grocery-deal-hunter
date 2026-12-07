import { NextRequest, NextResponse } from 'next/server';
import { consumeVerificationToken, isVerificationToken } from '@/src/lib/auth/email-verification';
import { validateOrigin } from '@/src/lib/security/validate-origin';
import { getClientIdentifier } from '@/src/lib/rate-limit/client-identifier';
import { checkRateLimit } from '@/src/lib/rate-limit/check-rate-limit';

const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
const invalid = () => NextResponse.json({ error: 'Verification link is invalid or expired.' }, { status: 400, headers });

// GET is intentionally unsupported: scanners opening email links cannot consume tokens.
export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return NextResponse.json({ error: 'Forbidden origin' }, { status: 403, headers });
  try {
    const limit = await checkRateLimit('verify', getClientIdentifier(request));
    if (!limit.allowed) return NextResponse.json({ error: 'Too many verification attempts.' },
      { status: 429, headers: { ...headers, 'Retry-After': String(limit.retryAfterSeconds) } });
    let body;
    try { body = await request.json(); } catch { return invalid(); }
    if (!body || !isVerificationToken(body.token)) return invalid();
    if (!await consumeVerificationToken(body.token)) return invalid();
    return NextResponse.json({ message: 'Email verified. You may now sign in.' }, { headers });
  } catch {
    return NextResponse.json({ error: 'Verification is temporarily unavailable. Please try again.' }, { status: 503, headers });
  }
}

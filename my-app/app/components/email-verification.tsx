'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { clearPendingVerification, normalizeVerificationEmail, readPendingVerification, rememberVerificationEmail } from '@/src/verification-state';

type Stage = 'loading' | 'inbox' | 'confirm' | 'invalid' | 'success';
function retrySeconds(response: Response, fallback: number) {
  const value = Number(response.headers.get('Retry-After'));
  return Number.isFinite(value) && value > 0 ? Math.min(Math.ceil(value), 3600) : fallback;
}

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function EmailVerification() {
  const client = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return client ? <VerificationFlow /> : <section className="auth-card verification-card">
    <h2>Verify your email</h2><p className="auth-intro" role="status">Loading verification details...</p>
  </section>;
}

function readInitialState() {
  const url = new URL(window.location.href);
  const candidate = new URLSearchParams(url.hash.slice(1)).get('token');
  const valid = !url.searchParams.has('token') && candidate && /^[A-Za-z0-9_-]{43}$/.test(candidate);
  const stored = readPendingVerification();
  const stage: Stage = valid ? 'confirm' : url.hash || url.searchParams.has('token') ? 'invalid' : 'inbox';
  return { stage, token: valid ? candidate : null, email: stored?.email ?? '', resendAt: stored?.resendAt ?? 0, now: Date.now() };
}

export function VerificationFlow() {
  const router = useRouter();
  const [initial] = useState(readInitialState);
  const token = useRef<string | null>(initial.token);
  const submitting = useRef(false);
  const [stage, setStage] = useState<Stage>(initial.stage);
  const [email, setEmail] = useState(initial.email);
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendAt, setResendAt] = useState(initial.resendAt);
  const [verifyAt, setVerifyAt] = useState(0);
  const [now, setNow] = useState(initial.now);

  useEffect(() => {
    const url = new URL(window.location.href);
    // Remove sensitive URL state before any submission. Never persist or render tokens.
    url.hash = ''; url.searchParams.delete('token');
    try { window.history.replaceState(window.history.state, '', url.pathname + url.search); }
    catch { token.current = null; window.location.replace('/verify-email'); }
  }, []);

  useEffect(() => {
    const remaining = Math.max(resendAt, verifyAt) - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(1000, remaining));
    return () => window.clearTimeout(timer);
  }, [resendAt, verifyAt, now]);

  const resendWait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const verifyWait = Math.max(0, Math.ceil((verifyAt - now) / 1000));

  async function verify() {
    if (submitting.current || !token.current || verifyWait > 0) return;
    submitting.current = true; setPending('verify'); setError('');
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        cache: 'no-store', body: JSON.stringify({ token: token.current }),
      });
      if (response.ok) {
        token.current = null; clearPendingVerification(); setStage('success');
        router.replace('/verify-email/success');
      } else if (response.status === 400) {
        token.current = null; setStage('invalid');
      } else if (response.status === 429) {
        setNow(Date.now()); setVerifyAt(Date.now() + retrySeconds(response, 60) * 1000);
        setError('Too many verification attempts. Please wait and try again.');
      } else setError('We could not verify your email right now. Please try again.');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { submitting.current = false; setPending(null); }
  }

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || resendWait > 0) return;
    const address = normalizeVerificationEmail(email);
    if (!address) { setError('Enter a valid email address.'); return; }
    submitting.current = true; setPending('resend'); setError(''); setNotice('');
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        cache: 'no-store', body: JSON.stringify({ email: address }),
      });
      if (response.ok || response.status === 429) {
        const seconds = retrySeconds(response, 60);
        const stored = rememberVerificationEmail(address, seconds);
        setEmail(address); setNow(Date.now()); setResendAt(stored?.resendAt ?? Date.now() + seconds * 1000);
        if (response.ok) setNotice('If eligible, a new verification email has been requested. Check your inbox and spam folder.');
        else setError('Too many requests. Please wait before requesting another email.');
      } else setError('We could not request an email right now. Please try again.');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { submitting.current = false; setPending(null); }
  }

  return <section className="auth-card verification-card" aria-labelledby="verification-title" aria-busy={pending !== null}>
    <svg className="verification-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 6 9 7 9-7" /></svg>
    <h2 id="verification-title">{stage === 'success' ? 'Email Verified Successfully' : 'Verify your email'}</h2>
    {stage === 'loading' ? <p className="auth-intro" role="status">Loading verification details...</p>
      : stage === 'success' ? <><p className="auth-intro">Your email is verified. Sign in to continue.</p><Link className="verification-sign-in" href="/login">Continue to Sign In</Link></>
        : <>
          <p className="auth-intro" role={stage === 'invalid' ? 'alert' : undefined}>{stage === 'confirm'
            ? 'Confirm below to verify the email address where you received this link.'
            : stage === 'invalid' ? 'This link is invalid, expired, or has already been used. Try signing in or request a new email below.'
              : 'Check your inbox for a GroceryHunter verification email. You need to verify your address before signing in.'}</p>
          {stage === 'confirm' ? <>
            <button className="auth-submit" type="button" onClick={verify} disabled={pending !== null || verifyWait > 0}>
              {pending === 'verify' ? 'Verifying...' : verifyWait > 0 ? `Try again in ${verifyWait}s` : 'Verify My Account'}
            </button>
            <p className="auth-help">Verification links expire after 30 minutes.</p>
          </> : <form className="auth-form" onSubmit={resend} aria-describedby="verification-help">
            <div className="auth-field"><label htmlFor="verification-email">Email address</label>
              <input id="verification-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                required maxLength={254} value={email} disabled={pending !== null}
                onChange={event => { setEmail(event.target.value); setError(''); setNotice(''); }} />
            </div>
            <button className="auth-submit" type="submit" disabled={pending !== null || resendWait > 0}>
              {pending === 'resend' ? 'Requesting email...' : resendWait > 0 ? `Resend in ${resendWait}s` : 'Resend verification email'}
            </button>
            <p id="verification-help" className="auth-help">Not seeing it? Check your spam or junk folder. Use the newest verification email.</p>
          </form>}
          {error && <p className="auth-feedback error" role="alert">{error}</p>}
          {notice && <p className="auth-feedback" role="status">{notice}</p>}
          {pending && <p className="auth-help" role="status">{pending === 'verify' ? 'Verifying your email...' : 'Requesting a verification email...'}</p>}
          <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
        </>}
    <div className="auth-guest"><Link href="/">Continue shopping as a guest</Link></div>
  </section>;
}

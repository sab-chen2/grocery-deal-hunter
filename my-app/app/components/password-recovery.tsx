'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { normalizeVerificationEmail } from '@/src/verification-state';
import { readRecovery, rememberRecovery, clearRecovery } from '@/src/password-recovery-state';
import { resetPasswordSchema } from '@/src/lib/validation/password-reset';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
function retrySeconds(response: Response) {
  const value = Number(response.headers.get('Retry-After'));
  return value > 0 && Number.isFinite(value) ? Math.min(Math.ceil(value), 3600) : 60;
}
function useCooldown(initialDeadline: number) {
  const [clock, setClock] = useState(() => ({ deadline: initialDeadline, now: Date.now() }));
  useEffect(() => {
    const remaining = clock.deadline - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setClock({ ...clock, now: Date.now() }), Math.min(1000, remaining));
    return () => window.clearTimeout(timer);
  }, [clock]);
  return [Math.max(0, Math.ceil((clock.deadline - clock.now) / 1000)),
    (deadline: number) => setClock({ deadline, now: Date.now() })] as const;
}

export default function PasswordRecovery({ mode }: { mode: 'request' | 'inbox' | 'reset' }) {
  const client = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return <section className="auth-card verification-card">
    {!client ? <p role="status">Loading...</p> : mode === 'reset' ? <ResetPasswordForm /> : <RecoveryRequest inbox={mode === 'inbox'} />}
  </section>;
}

export function RecoveryRequest({ inbox }: { inbox: boolean }) {
  const router = useRouter();
  const [initial] = useState(readRecovery);
  const [email, setEmail] = useState(initial?.email ?? '');
  const [wait, setDeadline] = useCooldown(initial?.resendAt ?? 0);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || wait > 0) return;
    const address = normalizeVerificationEmail(email);
    if (!address) { setError('Enter a valid email address.'); return; }
    submitting.current = true; setPending(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/auth/forgot-password', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify({ email: address }) });
      if (response.ok || response.status === 429) {
        const seconds = retrySeconds(response);
        setDeadline(rememberRecovery(address, seconds)?.resendAt ?? Date.now() + seconds * 1000);
        setEmail(address);
        if (response.ok) {
          setNotice('If we can reset your password, we will email you a link.');
          if (!inbox) router.push('/forgot-password/check-inbox');
        } else setError('Please wait before requesting another link.');
      } else setError('We could not request a link. Please try again later.');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { submitting.current = false; setPending(false); }
  }
  return <>
    <h2>{inbox ? 'Check your inbox' : 'Forgot your password?'}</h2>
    <p className="auth-intro">{inbox ? 'If we can reset your password, a link will arrive shortly. Check your spam folder, too.' : 'Enter your email address and we will help you choose a new password.'}</p>
    <form className="auth-form" onSubmit={submit} aria-busy={pending}>
      <div className="auth-field"><label htmlFor="recovery-email">Email address</label>
        <input id="recovery-email" name="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254}
          value={email} disabled={pending} onChange={event => { setEmail(event.target.value); setError(''); setNotice(''); }} />
      </div>
      <button className="auth-submit" type="submit" disabled={pending || wait > 0}>
        {pending ? 'Requesting link...' : wait > 0 ? `Try again in ${wait}s` : inbox ? 'Send another link' : 'Send reset link'}
      </button>
    </form>
    {pending && <p className="auth-help" role="status">Requesting your reset link...</p>}
    {error && <p className="auth-feedback error" role="alert">{error}</p>}
    {notice && <p className="auth-feedback" role="status">{notice}</p>}
    <p className="auth-help">Links expire after 30 minutes. Use the newest email.</p>
    <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
    <div className="auth-guest"><Link href="/">Continue shopping as a guest</Link></div>
  </>;
}

function readResetToken() {
  const url = new URL(window.location.href);
  const candidate = new URLSearchParams(url.hash.slice(1)).get('token');
  return !url.searchParams.has('token') && candidate && /^[A-Za-z0-9_-]{43}$/.test(candidate) ? candidate : null;
}
export function ResetPasswordForm() {
  const router = useRouter();
  const [initialToken] = useState(readResetToken);
  const token = useRef(initialToken);
  const submitting = useRef(false);
  const [invalid, setInvalid] = useState(!initialToken);
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [wait, setDeadline] = useCooldown(0);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.hash = ''; url.searchParams.delete('token');
    try { window.history.replaceState(window.history.state, '', url.pathname + url.search); }
    catch { token.current = null; window.location.replace('/reset-password'); }
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !token.current || wait > 0) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = resetPasswordSchema.safeParse({ token: token.current, password: data.get('password'), confirmPassword: data.get('confirmPassword') });
    if (!input.success) { setError('Use matching passwords between 12 and 128 characters.'); return; }
    submitting.current = true; setPending(true); setError('');
    try {
      const response = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin', cache: 'no-store', body: JSON.stringify(input.data) });
      if (response.ok) {
        token.current = null; form.reset(); clearRecovery(); setComplete(true);
        router.replace('/reset-password/success');
      } else if (response.status === 400) { token.current = null; form.reset(); setInvalid(true); }
      else if (response.status === 429) { setDeadline(Date.now() + retrySeconds(response) * 1000); setError('Please wait before trying again.'); }
      else setError('We could not change your password. Please try again.');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { submitting.current = false; setPending(false); }
  }
  if (complete) return <><h2>Password changed</h2><p className="auth-intro">Sign in with your new password.</p><Link className="verification-sign-in" href="/login">Continue to sign in</Link></>;
  if (invalid) return <><h2>Request a new link</h2><p className="auth-intro" role="alert">This link is missing, expired, or has already been used.</p><Link className="verification-sign-in" href="/forgot-password">Get a new reset link</Link><p className="auth-switch"><Link href="/login">Back to sign in</Link></p></>;
  return <><h2>Choose a new password</h2><p className="auth-intro">Use a password you do not use elsewhere.</p>
    <form className="auth-form" onSubmit={submit} aria-busy={pending}>
      <div className="auth-field"><label htmlFor="reset-password">New password</label>
        <div className="auth-password"><input id="reset-password" name="password" type={showPassword ? 'text' : 'password'} required minLength={12} maxLength={128} autoComplete="new-password" aria-describedby="reset-help" disabled={pending} />
          <button className="auth-show" type="button" disabled={pending} aria-pressed={showPassword} aria-controls="reset-password reset-confirm" aria-label={showPassword ? 'Hide passwords' : 'Show passwords'} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Hide' : 'Show'}</button></div>
      </div>
      <p id="reset-help" className="auth-help">Use between 12 and 128 characters.</p>
      <div className="auth-field"><label htmlFor="reset-confirm">Confirm new password</label><input id="reset-confirm" name="confirmPassword" type={showPassword ? 'text' : 'password'} required minLength={12} maxLength={128} autoComplete="new-password" disabled={pending} /></div>
      <button className="auth-submit" type="submit" disabled={pending || wait > 0}>{pending ? 'Changing password...' : wait > 0 ? `Try again in ${wait}s` : 'Change password'}</button>
    </form>
    {pending && <p className="auth-help" role="status">Changing your password...</p>}
    {error && <p className="auth-feedback error" role="alert">{error}</p>}
    <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
  </>;
}


'use client';

import Link from 'next/link';
import { useState, useRef, type FormEvent } from 'react';
import { readCredentials } from '@/src/lib/auth/validation';
import { useRouter } from 'next/navigation';
import { rememberVerificationEmail } from '@/src/verification-state';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup';
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current) return;

    setError('');

    const form = event.currentTarget;
    const result = readCredentials(new FormData(form), signup);

    if ('error' in result) {
      setError(result.error);
      return;
    }

    submitting.current = true;
    setPending(true);

    try {
      const response = await fetch(
        signup ? '/api/auth/register' : '/api/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'same-origin',
          cache: 'no-store',
          body: JSON.stringify({
            email: result.email,
            password: result.password,
          }),
        }
      );

      if (!response.ok) {
        switch (response.status) {
          case 400:
            setError('Please check your email and password.');
            break;

          case 401:
            setError('Invalid email or password.');
            break;

          case 403:
            if (!signup) {
              const body = await response.json().catch(() => null);
              if (body?.code === 'EMAIL_UNVERIFIED') {
                rememberVerificationEmail(result.email);
                router.push('/verify-email');
                return;
              }
            }
            setError('This page’s address could not be verified. Open the site at its approved address and try again.');
            break;

          case 429:
            setError('Too many attempts. Please try again later.');
            break;

          default:
            setError('Account access is temporarily unavailable. Please try again later.');
        }

        return;
      }

      form.reset();
      setShowPassword(false);

      if (signup) {
        rememberVerificationEmail(result.email, 60);
        router.push('/verify-email');
      } else {
        window.location.replace('/');
      }
    } catch {
      setError('Unable to connect. Please try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <div className="auth-card">
      <h2>
        {signup ? 'Create your account' : 'Log in to your account'}
      </h2>

      <p className="auth-intro" id="auth-description">
        {signup
          ? 'Create an account using your email address and password.'
          : 'Enter your email address and password to log in.'}
      </p>

      <form
        className="auth-form"
        method="post"
        onSubmit={submit}
        aria-describedby="auth-description"
        aria-busy={pending}
        onChange={() => {
          setError('');
        }}
      >
        <div className="auth-field">
          <label htmlFor="email">Email address</label>

          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            placeholder="you@example.com"
            disabled={pending}
          />
        </div>

        <div className="auth-field">
          <label htmlFor="password">Password</label>

          <div className="auth-password">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              required
              minLength={signup ? 12 : undefined}
              maxLength={128}
              aria-describedby={signup ? 'password-help' : undefined}
              disabled={pending}
            />

            <button
              type="button"
              className="auth-show"
              aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
              aria-pressed={showPassword}
              aria-controls={signup ? 'password confirmPassword' : 'password'}
              onClick={() => setShowPassword(value => !value)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {signup && (
            <p className="auth-help" id="password-help">
              Use between 12 and 128 characters.
            </p>
          )}
        </div>

        {signup && (
          <div className="auth-field">
            <label htmlFor="confirmPassword">Confirm password</label>

            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
              disabled={pending}
            />
          </div>
        )}

        {error && (
          <p className="auth-feedback error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="auth-submit"
          disabled={pending}
        >
          {pending
            ? 'Please wait...'
            : signup
              ? 'Create account'
              : 'Log in'}

          <span aria-hidden="true"> →</span>
        </button>
      </form>

      {!signup && <p className="auth-switch"><Link href="/forgot-password">Forgot password?</Link></p>}

      <p className="auth-switch">
        {signup ? 'Already have an account? ' : 'New here? '}

        <Link href={signup ? '/login' : '/signup'}>
          {signup ? 'Log in' : 'Create an account'}
        </Link>
      </p>

      <div className="auth-guest">
        <Link href="/">
          Continue shopping as a guest <span aria-hidden="true">→</span>
        </Link>

        <p>No account needed to build a list and compare prices.</p>
      </div>
    </div>
  );
}

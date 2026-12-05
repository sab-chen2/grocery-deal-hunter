
'use client';

import Link from 'next/link';
import { useEffect, useState, useRef } from 'react';

type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'guest'
  | 'unavailable';

export default function AuthNavigation() {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const loggingOut = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (response.status === 200) {
          setStatus('authenticated');
        } else if (response.status === 401) {
          setStatus('guest');
        } else {
          setStatus('unavailable');
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus('unavailable');
        }
      }
    }

    void checkSession();

    return () => controller.abort();
  }, []);

  async function logout() {
    if (loggingOut.current) return;

    loggingOut.current = true;
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
      });

      if (!response.ok) {
        setError('Unable to log out. Please try again.');
        return;
      }

      window.location.replace('/');
    } catch {
      setError('Unable to connect. Please try again.');
    } finally {
      loggingOut.current = false;
      setPending(false);
    }
  }

  if (status === 'loading') {
    return <span role="status">Checking session...</span>;
  }

  if (status === 'unavailable') {
    return <span role="status">Account access unavailable</span>;
  }

  if (status === 'guest') {
    return (
      <Link className="nav-login" href="/login">
        Log in ↗
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        className="nav-login"
        onClick={logout}
        disabled={pending}
      >
        {pending ? 'Logging out...' : 'Log out'}
      </button>

      {error && <span role="alert">{error}</span>}
    </>
  );
}

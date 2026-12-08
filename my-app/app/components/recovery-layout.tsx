import type { ReactNode } from 'react';

export default function RecoveryLayout({ children }: { children: ReactNode }) {
  return <main id="main-content" className="auth-page"><section className="auth-heading">
    <h1>Back to<br /><em>your list.</em></h1><p>A new password gets you back to planning your next shop.</p>
  </section>{children}</main>;
}

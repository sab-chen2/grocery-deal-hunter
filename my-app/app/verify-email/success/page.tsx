import Link from 'next/link';

export const metadata = { title: 'Email verified | Grocery Deal Hunter', referrer: 'no-referrer', robots: { index: false, follow: false } };

export default function Page() {
  return <main id="main-content" className="auth-page"><section className="auth-heading">
    <p className="eyebrow">YOU ARE READY</p><h1>Welcome<br /><em>to the table.</em></h1>
    <p>A little planning, a better grocery run, and more room in the budget.</p>
  </section><section className="auth-card verification-card" aria-labelledby="verified-title">
    <h2 id="verified-title">Email Verified Successfully</h2><p className="auth-intro">Your email address has been verified. Sign in to continue to your account.</p>
    <Link className="verification-sign-in" href="/login">Continue to Sign In</Link>
    <div className="auth-guest"><Link href="/">Continue shopping as a guest</Link></div>
  </section></main>;
}
